/**
 * IAM's public door (MODULE_BOUNDARIES, IAM card). Higher modules import only from here: the policy engine every
 * handler calls, the maker-checker mechanism (with the request still waiting on a subject, CR-067), principal display
 * names, the staff sessions seen from an address (QUO, abuse case 40), the active staff by id and display name (RPT, CR-068), a customer's storefront login read and closed for a data-subject request (MDM, ADR-0121), the ScopeNames port MDM implements, and
 * integrations' principals, scopes and keys for the API module (`ApiCredentials`, ADR-0112).
 */
export { Authoriser, type AuthoriseScope } from './application/authoriser';
export type { GrantScope } from './domain/authorisation-policy';
export { Approvals, type ApprovalHandler, type ApprovalJudgement, type ApprovalListing, type ApprovalRecord, type NewApproval, type WaitingApproval } from './application/approvals';
export { PRINCIPAL_NAMES, type PrincipalNames, type PrincipalRef } from './application/principal-names';
export { STAFF_SESSIONS_SEEN, type StaffSessionSeen, type StaffSessionsSeen } from './application/staff-sessions-seen';
export { ACTIVE_STAFF, type ActiveStaff } from './application/active-staff';
export { CUSTOMER_LOGINS, type CustomerLoginRecord, type CustomerLogins } from './application/customer-logins';
export { ScopeNamesRegistry } from './application/authentication.service';
export type { BranchRefRecord, LocationRefRecord, ScopeNames } from './application/ports';
export { AccessAdmin, type UserCreatedView } from './application/access-admin';
export { RoleAdmin } from './application/role-admin';
export { ApiCredentials, type ApiCredentialRecord, type IntegrationScope, type IssuedKey } from './application/api-credentials';
export { AuthenticationService } from './application/authentication.service';
export { IamModule } from './iam.module';
