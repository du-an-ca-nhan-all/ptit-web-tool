export interface LmsCourseOverviewItem {
  id: string;
  courseCode: string;
  courseName: string;
  fullName: string;
  instructor?: string;
  instructorImg?: string;
  category?: string;
  progressPercent: number;
  completedActivities: number;
  totalActivities: number;
  grade?: string | null;
  url: string;
  isCompleted: boolean;
}

export interface LmsDashboardOverview {
  userFullName: string;
  username: string;
  stats: {
    enrolledCourses: number;
    completedActivities: number;
    completedCourses: number;
    dueActivities: number;
  };
  courses: LmsCourseOverviewItem[];
  lastSyncAt: string;
  isCachedDb?: boolean;
  isLiveSync?: boolean;
  syncWarning?: string;
}

export interface LmsActivityItem {
  id: string;
  type: string;
  name: string;
  url: string;
  isCompleted?: boolean;
}

export interface LmsSectionItem {
  id?: string;
  title: string;
  activities: LmsActivityItem[];
}

export interface LmsLoginResult {
  token: string;
  sesskey: string;
  username: string;
  cookieHeader: string;
}

export interface LmsPopupNotification {
  id: number;
  useridfrom?: number;
  useridto?: number;
  subject: string;
  shortenedsubject?: string;
  text?: string;
  fullmessage?: string;
  fullmessagehtml?: string;
  smallmessage?: string;
  contexturl?: string | null;
  contexturlname?: string | null;
  timecreated: number;
  timecreatedpretty?: string;
  timeread?: number | null;
  read: boolean;
  deleted?: boolean;
  component?: string;
  eventtype?: string;
}

export interface FetchLmsNotificationsResult {
  notifications: LmsPopupNotification[];
  unreadCount: number;
  sesskey: string;
  cookieHeader: string;
  newToken?: string;
}
