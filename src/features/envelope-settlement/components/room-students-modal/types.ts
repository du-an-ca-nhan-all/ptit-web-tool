import { ExamRecord, ExamSession, LoginUser } from '../../../../types';

export interface RoomStudentsModalProps {
  isOpen: boolean;
  onClose: () => void;
  session: ExamSession | null;
  records?: ExamRecord[];
  loginUsers?: LoginUser[];
  userClass?: string;
  initialClassFilter?: string;
}

export interface ClassBreakdownItem {
  className: string;
  count: number;
}
