export interface UsernameDirectory {
  isAvailable(username: string): Promise<boolean>;
  isEmailAvailable(email: string): Promise<boolean>;
  findLoginEmail(username: string): Promise<string | null>;
}
