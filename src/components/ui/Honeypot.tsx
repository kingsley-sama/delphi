import { HONEYPOT_FIELD } from "@/lib/submissions";

/**
 * Hidden field that people never see or fill, but form-filling bots do.
 * The submissions API silently drops any request where it has a value.
 */
export function Honeypot() {
  return (
    <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label>
        Leave this field empty
        <input type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" />
      </label>
    </div>
  );
}
