# NEXT TOUCH roadmap
- [x] Verify hydration and module loading on direct navigation with saved locale/session state; prevent personalised-shell hydration races. All seven routes in he/ru/en and authenticated account reload passed without runtime/module errors.
- [x] Stage 1: multilingual mobile shell, metadata and locale checks.
- [x] Stage 2 foundation: mobile signup/sign-in, authenticated UUID copy, pending-account database gates and private preferences.
- [ ] Stage 2 remainder: owner provisioning and owner approval/scoped-access UI and tests wait for Liad's explicit UUID confirmation; never promote the first signup. Real email confirmation/recovery and social OAuth round trips remain unverified.
- [ ] Stages 3–10: sequential implementation and validation as specified in docs/next-touch-spec.md; do not skip prerequisites or publish.