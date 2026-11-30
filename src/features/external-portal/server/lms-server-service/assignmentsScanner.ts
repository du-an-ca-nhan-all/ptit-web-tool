import { LMS_BASE_URL, LMS_USER_AGENT } from './constants';
import { resolveLmsSession } from './notificationsService';

export interface LmsAssignmentItem {
  id: string;
  courseId: string;
  courseName: string;
  courseProgress: number;
  title: string;
  url: string;
  sectionTitle: string;
  openedText?: string;
  dueText?: string;
  submissionStatus: string;
  gradingStatus?: string;
  timeRemaining?: string;
  attachedFiles: string[];
  hasTeacherAttachment: boolean;
  isSubmitted: boolean;
  isGraded: boolean;
  isOverdue: boolean;
}

export interface ScanLmsAssignmentsResult {
  totalCoursesScanned: number;
  totalAssignmentsFound: number;
  pendingAssignments: LmsAssignmentItem[];
  newToken?: string;
}

interface EnrolledCourseLite {
  id: string;
  fullname: string;
  progress: number;
}

interface CandidateAssignLink {
  id: string;
  courseId: string;
  courseName: string;
  courseProgress: number;
  title: string;
  url: string;
  sectionTitle: string;
}

const GENERAL_ASSIGNMENT_NAME_REGEX =
  /^\s*bài\b|bài\s*tập|tiểu\s*luận|thu\s*hoạch|quá\s*trình|nộp\s*bài|assignment/i;

function decodeHtml(str: string): string {
  return str
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;/gi, "'");
}

function stripTags(html: string): string {
  return decodeHtml(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += limit) {
    const chunk = items.slice(i, i + limit);
    const chunkResults = await Promise.all(chunk.map(worker));
    results.push(...chunkResults);
  }
  return results;
}

async function fetchEnrolledCoursesLite(
  cookieHeader: string,
  sesskey: string
): Promise<EnrolledCourseLite[]> {
  const ajaxUrl = `${LMS_BASE_URL}/lib/ajax/service.php?sesskey=${encodeURIComponent(sesskey)}&info=core_course_get_enrolled_courses_by_timeline_classification`;
  const res = await fetch(ajaxUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookieHeader,
      'User-Agent': LMS_USER_AGENT,
      Origin: LMS_BASE_URL,
      Referer: `${LMS_BASE_URL}/my/courses.php`,
    },
    body: JSON.stringify([
      {
        index: 0,
        methodname: 'core_course_get_enrolled_courses_by_timeline_classification',
        args: { classification: 'all', limit: 0, offset: 0, sort: 'fullname' },
      },
    ]),
  });

  if (!res.ok) {
    throw new Error(`Không thể tải danh sách môn học LMS (HTTP ${res.status})`);
  }

  const json = await res.json();
  const list = json?.[0]?.data?.courses;
  if (!Array.isArray(list)) return [];

  return list
    .filter((c: any) => c && c.id)
    .map((c: any) => ({
      id: String(c.id),
      fullname: stripTags(String(c.fullname || c.shortname || `Môn ${c.id}`)),
      progress: typeof c.progress === 'number' ? Math.round(c.progress) : 0,
    }));
}

function extractGeneralSectionHtml(courseHtml: string): { title: string; html: string } {
  // Ưu tiên lấy đúng section-0 ("Thông tin chung") trước section-1
  const sec0Start = courseHtml.search(/<li[^>]*id=["']section-0["'][^>]*>/i);
  if (sec0Start !== -1) {
    const afterSec0 = courseHtml.slice(sec0Start);
    const nextSecIdx = afterSec0.search(/<li[^>]*id=["']section-[1-9]\d*["'][^>]*>/i);
    const sec0Html = nextSecIdx !== -1 ? afterSec0.slice(0, nextSecIdx) : afterSec0.slice(0, 60000);
    const titleMatch = sec0Html.match(/class="[^"]*sectionname[^"]*"[^>]*>([\s\S]*?)<\/(?:h[1-6]|a|span)>/i);
    return {
      title: titleMatch ? stripTags(titleMatch[1]) || 'Thông tin chung' : 'Thông tin chung',
      html: sec0Html,
    };
  }
  return { title: 'Thông tin chung', html: courseHtml };
}

function extractCandidateAssignmentsFromCourse(
  course: EnrolledCourseLite,
  courseHtml: string
): CandidateAssignLink[] {
  const { title: sectionTitle, html: secHtml } = extractGeneralSectionHtml(courseHtml);
  const candidates: CandidateAssignLink[] = [];
  const seenIds = new Set<string>();

  // 1. Lấy toàn bộ hoạt động mod/assign trong mục Thông tin chung
  const assignRegex =
    /href="(https:\/\/lms\.pttc1\.edu\.vn\/mod\/assign\/view\.php\?id=(\d+))"[^>]*>([\s\S]*?)<\/a>/gi;
  let match: RegExpExecArray | null;
  while ((match = assignRegex.exec(secHtml)) !== null) {
    const url = match[1];
    const actId = match[2];
    // Loại bỏ hậu tố "Bài tập" thừa của Moodle screen-reader nếu có
    const rawTitle = stripTags(match[3]).replace(/\s+Bài tập$/i, '').trim();
    if (!seenIds.has(actId) && rawTitle) {
      seenIds.add(actId);
      candidates.push({
        id: actId,
        courseId: course.id,
        courseName: course.fullname,
        courseProgress: course.progress,
        title: rawTitle,
        url,
        sectionTitle,
      });
    }
  }

  // 2. Quét thêm toàn trang khóa học các mod/assign có tên bắt đầu bằng "Bài" hoặc từ khóa bài tập/tiểu luận
  const fallbackAssignRegex =
    /href="(https:\/\/lms\.pttc1\.edu\.vn\/mod\/assign\/view\.php\?id=(\d+))"[^>]*>([\s\S]*?)<\/a>/gi;
  while ((match = fallbackAssignRegex.exec(courseHtml)) !== null) {
    const url = match[1];
    const actId = match[2];
    const rawTitle = stripTags(match[3]).replace(/\s+Bài tập$/i, '').trim();
    if (!seenIds.has(actId) && rawTitle && GENERAL_ASSIGNMENT_NAME_REGEX.test(rawTitle)) {
      seenIds.add(actId);
      candidates.push({
        id: actId,
        courseId: course.id,
        courseName: course.fullname,
        courseProgress: course.progress,
        title: rawTitle,
        url,
        sectionTitle,
      });
    }
  }

  return candidates;
}

function parseAssignmentDetailHtml(candidate: CandidateAssignLink, html: string): LmsAssignmentItem {
  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const pageTitle = h1Match ? stripTags(h1Match[1]) : '';
  const title = pageTitle && pageTitle.length <= 160 ? pageTitle : candidate.title;

  // Trích ngày Bắt đầu / Hạn chót
  const openedMatch = html.match(/(?:Bắt đầu|Opened)\s*:\s*<\/strong>([^<]+)/i) ||
    html.match(/(?:Bắt đầu|Opened)\s*:\s*([^<\n]+)/i);
  const dueMatch = html.match(/(?:Hạn chót|Due)\s*:\s*<\/strong>([^<]+)/i) ||
    html.match(/(?:Hạn chót|Due)\s*:\s*([^<\n]+)/i);

  const openedText = openedMatch ? stripTags(openedMatch[1]) : undefined;
  const dueText = dueMatch ? stripTags(dueMatch[1]) : undefined;

  // Trích danh sách file đề bài do giảng viên đính kèm (mod_assign/introattachment hoặc mod_assign/intro)
  const attachedFiles: string[] = [];
  const seenFiles = new Set<string>();
  const attachRegex =
    /<a[^>]*href="[^"]*\/pluginfile\.php\/\d+\/mod_assign\/(?:introattachment|intro)\/[^"]+"[^>]*>([\s\S]*?)<\/a>/gi;
  let attachMatch: RegExpExecArray | null;
  while ((attachMatch = attachRegex.exec(html)) !== null) {
    const fileName = stripTags(attachMatch[1]);
    if (fileName && !seenFiles.has(fileName)) {
      seenFiles.add(fileName);
      attachedFiles.push(fileName);
    }
  }
  const hasTeacherAttachment = attachedFiles.length > 0;

  // Trích bảng trạng thái nộp bài
  let submissionStatus = 'Chưa có bài nộp';
  let gradingStatus: string | undefined;
  let timeRemaining: string | undefined;
  let isSubmitted = false;
  let isGraded = false;
  let isOverdue = false;

  const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let rowMatch: RegExpExecArray | null;
  while ((rowMatch = rowRegex.exec(html)) !== null) {
    const rowHtml = rowMatch[1];
    const thMatch = rowHtml.match(/<th[^>]*>([\s\S]*?)<\/th>/i);
    const tdMatch = rowHtml.match(/<td([^>]*)>([\s\S]*?)<\/td>/i);
    if (!thMatch || !tdMatch) continue;

    const label = stripTags(thMatch[1]).toLowerCase();
    const tdAttrs = tdMatch[1] || '';
    const value = stripTags(tdMatch[2]);

    if (label.includes('trạng thái nộp') || label.includes('submission status')) {
      submissionStatus = value || submissionStatus;
      const valLower = value.toLowerCase();
      isSubmitted =
        tdAttrs.includes('submissionstatussubmitted') ||
        valLower.includes('đã nộp') ||
        valLower.includes('submitted for grading');
    } else if (label.includes('chấm điểm') || label.includes('grading status')) {
      gradingStatus = value;
      const valLower = value.toLowerCase();
      isGraded =
        (valLower.includes('đã chấm') || valLower.includes('graded')) &&
        !valLower.includes('chưa chấm') &&
        !valLower.includes('not graded');
    } else if (label.includes('thời gian còn lại') || label.includes('time remaining')) {
      timeRemaining = value;
      const valLower = value.toLowerCase();
      isOverdue =
        tdAttrs.includes('overdue') ||
        valLower.includes('quá hạn') ||
        valLower.includes('overdue');
    }
  }

  return {
    id: candidate.id,
    courseId: candidate.courseId,
    courseName: candidate.courseName,
    courseProgress: candidate.courseProgress,
    title,
    url: candidate.url,
    sectionTitle: candidate.sectionTitle,
    openedText,
    dueText,
    submissionStatus,
    gradingStatus,
    timeRemaining,
    attachedFiles,
    hasTeacherAttachment,
    isSubmitted,
    isGraded,
    isOverdue,
  };
}

/**
 * Quét toàn bộ môn học LMS để tìm các bài tập cần nộp (mục Thông tin chung / tên bắt đầu bằng "Bài" / mod/assign)
 * và kiểm tra trạng thái nộp bài thực tế của từng bài tập.
 */
export async function scanAllLmsPendingAssignments(account: {
  username: string;
  password?: string;
  token?: string | null;
}): Promise<ScanLmsAssignmentsResult> {
  const { cookieHeader, sesskey, newToken } = await resolveLmsSession(account);
  const courses = await fetchEnrolledCoursesLite(cookieHeader, sesskey);

  const courseCandidatesLists = await runWithConcurrency(courses, 5, async (course) => {
    try {
      const res = await fetch(`${LMS_BASE_URL}/course/view.php?id=${course.id}`, {
        headers: {
          Cookie: cookieHeader,
          'User-Agent': LMS_USER_AGENT,
        },
      });
      if (!res.ok) return [] as CandidateAssignLink[];
      const html = await res.text();
      return extractCandidateAssignmentsFromCourse(course, html);
    } catch {
      return [] as CandidateAssignLink[];
    }
  });

  const allCandidates = courseCandidatesLists.flat();

  const detailedItems = await runWithConcurrency(allCandidates, 5, async (candidate) => {
    try {
      const res = await fetch(candidate.url, {
        headers: {
          Cookie: cookieHeader,
          'User-Agent': LMS_USER_AGENT,
        },
      });
      if (!res.ok) return null;
      const html = await res.text();
      return parseAssignmentDetailHtml(candidate, html);
    } catch {
      return null;
    }
  });

  const validItems = detailedItems.filter((item): item is LmsAssignmentItem => item !== null);
  const pendingAssignments = validItems
    .filter((item) => {
      if (item.isSubmitted || item.isGraded) return false;
      // Bài tập có hạn chót: luôn lấy; Bài tập chưa đặt hạn chót: chỉ lấy khi giảng viên đã đính kèm file đề bài
      return Boolean(item.dueText) || item.hasTeacherAttachment;
    })
    .sort((a, b) => {
      // Ưu tiên: có hạn chót trước, rồi môn đang học (<100%), rồi theo tên môn
      const aHasDue = a.dueText ? 1 : 0;
      const bHasDue = b.dueText ? 1 : 0;
      if (aHasDue !== bHasDue) return bHasDue - aHasDue;
      const aInProgress = a.courseProgress < 100 ? 1 : 0;
      const bInProgress = b.courseProgress < 100 ? 1 : 0;
      if (aInProgress !== bInProgress) return bInProgress - aInProgress;
      return a.courseName.localeCompare(b.courseName, 'vi');
    });

  return {
    totalCoursesScanned: courses.length,
    totalAssignmentsFound: validItems.length,
    pendingAssignments,
    newToken,
  };
}
