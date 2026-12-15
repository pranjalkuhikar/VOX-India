import { describe, expect, it } from "vitest";
import { escapeHtml } from "./email.service";

describe("email notification helpers", () => {
  it("escapes HTML special characters in user-provided content", () => {
    expect(escapeHtml(`<script>alert("x") & 'y'</script>`))
      .toBe("&lt;script&gt;alert(&quot;x&quot;) &amp; &#39;y&#39;&lt;/script&gt;");
  });

  it("leaves ordinary text readable", () => {
    expect(escapeHtml("VOX One quotation")).toBe("VOX One quotation");
  });
});
