import type {
  StudyBuddy,
  StudyBuddyFilters,
  StudyBuddyRemoveOutcome,
  StudyBuddyRequestOutcome,
  StudyBuddyResponseOutcome,
} from "@/models/peers/study-buddy.model";

export interface StudyBuddyRepository {
  discover(filters: StudyBuddyFilters, limit: number): Promise<StudyBuddy[]>;
  listConnections(): Promise<StudyBuddy[]>;
  sendRequest(studentId: string): Promise<StudyBuddyRequestOutcome>;
  respondToRequest(
    requesterId: string,
    accept: boolean,
  ): Promise<StudyBuddyResponseOutcome>;
  remove(studentId: string): Promise<StudyBuddyRemoveOutcome>;
}
