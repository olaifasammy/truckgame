export interface UserAccount {
  username: string;
  email: string;
  passwordHash: string;
  companyName: string;
  companyInitials?: string;
  startingRegion?: string;
  startingHubId?: string;
  createdAt: number;
}
