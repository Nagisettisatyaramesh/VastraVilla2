"use client";
export function TrackForm({ no, bad, onSubmit }: { no?: string; bad?: string; onSubmit: (no: string, phone: string) => void }) {
  return (
    <form className="grid max-w-md gap-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); onSubmit(String(f.get("no") ?? no).trim().toUpperCase(), String(f.get("phone"))); }}>
      {!no && <label className="field"><span>Order number</span><input name="no" className="inp uppercase num" required maxLength={40} autoComplete="off" /></label>}
      <label className="field"><span>Mobile number used on the order</span><input name="phone" className="inp num" type="tel" inputMode="tel" autoComplete="tel-national" required /></label>
      {bad && <p className="err" role="alert">{bad}</p>}
      <button className="btn">Find my order</button>
    </form>
  );
}
