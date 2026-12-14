"use client";
import type { Address } from "@/lib/types";

export const STATES = ["Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal"];

export function AddressFields({ v, onPin }: { v?: Partial<Address>; onPin?: (pin: string) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="field"><span>Full name</span><input name="name" className="inp" autoComplete="name" required maxLength={100} defaultValue={v?.name} /></label>
      <label className="field"><span>Mobile number</span><input name="phone" className="inp num" type="tel" inputMode="tel" autoComplete="tel-national" required pattern="(\+?91[ \-]?)?[6-9][0-9]{4}[ ]?[0-9]{5}" title="A 10-digit Indian mobile number" defaultValue={v?.phone} /></label>
      <label className="field sm:col-span-2"><span>House, building and street</span><input name="line1" className="inp" autoComplete="address-line1" required maxLength={160} defaultValue={v?.line1} /></label>
      <label className="field sm:col-span-2"><span>Area or landmark (optional)</span><input name="line2" className="inp" autoComplete="address-line2" maxLength={160} defaultValue={v?.line2 ?? ""} /></label>
      <label className="field"><span>PIN code</span><input name="pincode" className="inp num" inputMode="numeric" autoComplete="postal-code" required pattern="[1-9][0-9]{5}" maxLength={6} title="A 6-digit PIN code" defaultValue={v?.pincode} onChange={(e) => /^[1-9]\d{5}$/.test(e.target.value) && onPin?.(e.target.value)} /></label>
      <label className="field"><span>City</span><input name="city" className="inp" autoComplete="address-level2" required maxLength={80} defaultValue={v?.city} /></label>
      <label className="field sm:col-span-2"><span>State</span><select name="state" className="inp" autoComplete="address-level1" required defaultValue={v?.state ?? ""}><option value="" disabled>Choose a state</option>{STATES.map((s) => <option key={s}>{s}</option>)}</select></label>
    </div>
  );
}
