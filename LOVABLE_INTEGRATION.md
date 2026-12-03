# Integrating BST Field Diagnostic into Lovable.dev

This module is structured as a self-contained React + TypeScript + Tailwind package under `src/bst-diagnostic/`.

## 1. Copy the Portable Module into Your Lovable.dev Repo
1. Copy `src/bst-diagnostic/` into your Lovable project's `src/` directory.
2. Copy `public/clumps/` into your Lovable project's `public/` directory (for local testing before Supabase is wired up).
3. Ensure these frontend packages are installed in Lovable: `lucide-react`, `jsqr`, `qrcode`, `@types/qrcode`.
4. Copy the `--bst-*` CSS custom properties and `@media print` rules from `src/index.css` into your Lovable global stylesheet, overriding any color or font variable to match your brand.

## 2. Host the Gemini Live WebSocket Relay (`server.ts`)
Because the Gemini Live API uses persistent server-side WebSockets with `GEMINI_API_KEY`, deploy `server.ts` (for example on Cloud Run, Fly.io, or Render) with:
- `GEMINI_API_KEY` set in server secrets
- `ALLOWED_ORIGINS=https://your-lovable-site.com`

## 3. Mount `<BSTFieldDiagnostic />` in Lovable.dev
```tsx
import { BSTFieldDiagnostic, ClumpRepository } from "./bst-diagnostic";

// Optional: plug in your Lovable Supabase database adapter when ready
const supabaseClumpRepo: ClumpRepository = {
  async listClumps() { /* query supabase clumps table */ return []; },
  async getClumpByCode(code) { /* query by clump_id */ return null; },
  async recordInspection(clumpId, diagnosis) { /* insert inspection row */ return null; },
};

export function FieldDiagnosticPage() {
  return (
    <BSTFieldDiagnostic
      serverWsUrl="wss://your-bst-relay.run.app/api/live"
      clumpProvider={supabaseClumpRepo}
      defaultMode="bamboo"
    />
  );
}
```
