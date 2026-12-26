import { LoginUser } from '../../../../types';

export interface GlobalSyncQueueManagerProps {
  currentUser: LoginUser;
}

export interface JobScheduleFormItem {
  isEnabled: boolean;
  scheduleTime: string;
  intervalDays?: number;
}

export interface TodayExamsWindowFormItem {
  isEnabled: boolean;
  startTime: string;
  endTime: string;
}

export type JobConfigKey =
  | 'timetableJob'
  | 'gradesJob'
  | 'lmsJob'
  | 'examsJob'
  | 'slinkGradesJob'
  | 'profileJob'
  | 'classmateContactsJob'
  | 'defaultPasswordCheckJob';

export interface SyncConfigFormState {
  isEnabled: boolean;
  timetableJob: JobScheduleFormItem;
  gradesJob: JobScheduleFormItem;
  lmsJob: JobScheduleFormItem;
  examsJob: JobScheduleFormItem;
  todayExamsJob: TodayExamsWindowFormItem;
  slinkGradesJob: JobScheduleFormItem;
  profileJob: JobScheduleFormItem;
  classmateContactsJob: JobScheduleFormItem;
  defaultPasswordCheckJob: JobScheduleFormItem;
}
