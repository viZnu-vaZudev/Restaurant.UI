# Global Admin lavender review

Implements the owner's latest approved light/pale-lavender/purple master reference in the existing Codex task. Work is based on official UI main `ecac50e00c3ee83d725e7531a08e041355a0f6c0` and API main `db0abe18eefccb2321101e710b19b0a38f037dfe`, using the corresponding developer forks and `feature/global-admin-lavender` branches. Existing emerald work and the owner's `dev_vv_LocalSetup` branch are preserved.

## Screens and integration

| Screen | Existing authorized API source |
| --- | --- |
| Overview and network | `/api/v1/saas/admin/dashboard` and `/audit` |
| Tenants and branches | `/tenants/page`, `/tenants/{tenantId}`, existing branch and onboarding actions |
| Plans | `/plans/page` and existing plan operations |
| Billing | `/subscriptions/page`, `/payments/page`, existing verification/rejection and reminder operations |
| Revenue and reports | `/reports/revenue`, `/reports/revenue/export` with existing PDF/CSV contracts |
| Settings | `/platform`, `/settings`, existing configuration operations |
| Support and announcements | Existing tickets, announcements, support grants and scoped support inspection |
| Audit and permissions | Existing audit events, administrator directory, permission catalogue and versioned permission-set operations |
| Login and MFA | Existing BFF/Identity/OpenIddict journey and app-local callback |

Sidebar navigation retains existing route keys and authorization. The mobile drawer uses the native modal dialog focus trap, Escape/backdrop dismissal and focus restoration. Audit history and permission administration have permission-aware inner tabs. The profile and sign-out remain reachable on desktop and mobile.

The overview uses actual backend aggregates, six monthly revenue buckets, current subscription status and actual audit events. The geographic illustration is decorative and explicitly labelled “Location data unavailable.” Financial coverage remains accessible in a disclosure. Revenue aggregates retain the backend's UTC period semantics and are labelled accordingly. Activity and record timestamps display Asia/Kolkata. Revenue report filters accept Asia/Kolkata and convert boundaries to UTC for the existing API/export contract.

## Necessary identity compatibility

The issuer renders shared login/MFA HTML for multiple applications. A small paired API change carries a fixed cosmetic Global Admin presentation hint through the existing validated issuer return URL and adds a scoped body class. A validated `light`/`dark` preference cookie keeps the selected appearance consistent across Angular and issuer pages. The hint has no authorization or claim semantics. Existing authentication, MFA, CSRF, redirect validation, PKCE and tenant policies remain in place. Other applications retain their current presentation.

There are no database schema, migration, business endpoint or OpenAPI changes. All four generated-client checks pass. Merge the UI PR before its paired API compatibility PR so the API build can consume the shared stylesheet source. Deployment and merging remain human-controlled.

A newly reported `domutils` advisory required updating the compatible development-only parser dependency to 4.1.2 in all three application lockfiles. Other application source and functionality remain outside this redesign.

## Verification

- Global Admin production build and 10 component tests passed on the final visual source.
- Portal production build and 18 tests, plus Customer production build and 4 tests passed for shared-style and dependency compatibility.
- API regression suite passed 113 tests with zero skipped.
- Design-system enforcement, four generated-client checks, YAML/shell workflow validation and npm/NuGet security audits passed.
- Independent source review accepted UI `fb5c64a` and API `309401d`, including the resolved drawer logout-focus and Audit log drill-down findings.
- Independent browser evidence covers both themes across 320, 390, 768, 1024, 1440, 1920 and landscape, all nine navigation destinations, inner tabs, actual backend operations and exports. Final test logs and screenshot evidence are linked in the PRs.

## Scope limits

Existing backend financial coverage is verified subscription payments. Expense/profit and geographic records are unavailable and are represented explicitly. The monthly chart continues to use existing UTC aggregate buckets. Browser coverage uses sandboxed Chromium with trusted HTTPS and simulated viewports. Physical devices and WebKit were unavailable. Test data is isolated from development and production databases. Actual token consumption is unavailable.

## Final independent browser evidence

Seven unique browser regressions passed on the final production source: the 126-view navigation/theme matrix, explicit API/navigation restrictions, real mutations/payment verification/exports/logout, the 320px permission dialog with focus restoration and pagination/deep-link checks, explicit login/MFA themes, existing MFA enforcement, and existing versioned permission assignment. Actual UI PDF/CSV download bytes matched the API responses. HTTPS certificates were verified and Chromium sandboxing remained enabled. Earlier selector/fixture failures and dark identity contrast were corrected and affected checks passed on retest.

| Screenshot | Capture |
| --- | --- |
| [Desktop overview](overview-desktop.png) | Light, 1440px |
| [Mobile overview](overview-mobile.png) | Light, 390px |
| [Dark overview](overview-dark.png) | Dark, 1440px |
| [Plans](plans-desktop.png) | Light, 1440px |
| [Login](login-desktop.png) | Light, 1440px |
| [Dark login](login-dark.png) | Dark, 1440px |
| [Mobile MFA](mfa-mobile.png) | Light, 320px |
| [Permissions dialog](permissions-320.png) | 320px regression |

Captures show real API responses from isolated test records. Password and authenticator fields are blank. Reviewed production source is UI `fb5c64a14d68a46307bb710edb5504a8738ae516` and API `309401da148411a325de300dddab6c2857993b13`; subsequent delivery changes contain test automation, this record and screenshots.
