"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { ArrowUpRight, ChevronDown, Leaf, X } from "lucide-react";
import { CROPS, type CropFilter } from "@/lib/types";
export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`brand ${compact ? "brand-dark" : ""}`}>
      <img
        src="/images/lookupdrone-logo.png"
        alt="Look UpDrone logo"
        className="brand-logo"
      />
      <div>
        <strong>Look UpDrone</strong>
        <small>CROP INTELLIGENCE</small>
      </div>
    </div>
  );
}
export function CropIcon({ crop, size = 34 }: { crop: string; size?: number }) {
  return <span className={`crop-icon crop-${crop}`} style={{ width: size + 14, height: size + 14 }}><svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">{crop === "tomato" ? <><path d="M24 14C15 10 6 17 8 29C10 41 22 43 30 39C39 39 43 28 38 19C34 13 29 12 24 14Z" fill="#E9775E"/><path d="M12 25C12 21 15 18 18 18" stroke="#F8A88A" strokeWidth="3" strokeLinecap="round"/><path d="M24 17L15 12L21 12L21 7L26 12L34 10L29 16L34 21L25 18L20 22Z" fill="#538357"/><path d="M24 13C23 9 25 6 28 5" stroke="#3E6B44" strokeWidth="2.5" strokeLinecap="round"/></> : crop === "chili" ? <><path d="M31 14C42 22 32 34 19 39C13 42 8 42 5 41C20 34 24 24 25 17L31 14Z" fill="#DF7967"/><path d="M29 20C30 27 25 32 22 34" stroke="#F6A68C" strokeWidth="2" strokeLinecap="round"/><path d="M24 19L24 12L31 12L35 18L28 17Z" fill="#588651"/><path d="M28 14C25 9 27 5 32 5" stroke="#3E7245" strokeWidth="3" strokeLinecap="round"/></> : <><path d="M30 9C39 13 37 26 30 37L23 44L16 36C12 25 16 12 24 8L30 9Z" fill="#74A263" transform="rotate(23 25 25)"/><path d="M28 9C30 6 33 4 35 6" stroke="#3E734D" strokeWidth="2.5" strokeLinecap="round"/><path d="M25 13L22 18L25 22L21 27L23 31L20 36M30 15L27 19L30 23L26 28L27 31" stroke="#4D824E" strokeWidth="2.4" strokeLinecap="round"/><path d="M19 17L18 21M17 25L17 29M31 29L29 34" stroke="#B8CF8A" strokeWidth="2" strokeLinecap="round"/></>}</svg></span>;
}
export function CropSelect({ value, onChange, small = false, allLabel = "All crops" }: { value: CropFilter; onChange: (value: CropFilter) => void; small?: boolean; allLabel?: string }) {
  return <div className={`select-wrap ${small ? "small" : ""}`}><Leaf size={14}/><select aria-label="Select crops" value={value} onChange={e => onChange(e.target.value as CropFilter)}><option value="all">{allLabel}</option>{CROPS.map(c => <option key={c.id} value={c.id}>{c.name} ({c.local})</option>)}</select><ChevronDown size={13}/></div>;
}
export function Modal({ title, children, onClose, wide = false }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); return () => { dialog?.close(); }; }, []);
  return <dialog ref={ref} className={`modal ${wide ? "modal-wide" : ""}`} onCancel={onClose} onClick={e => { if (e.target === e.currentTarget) onClose(); }}><div className="modal-inner"><div className="modal-heading"><h2>{title}</h2><button aria-label="Close dialog" className="icon-button" onClick={onClose}><X size={20}/></button></div>{children}</div></dialog>;
}
export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) { return <div className="empty-state"><span className="empty-icon"><Leaf size={27}/></span><h3>{title}</h3><p>{text}</p>{action}</div>; }
export function SectionLink({ children, onClick }: { children: ReactNode; onClick: () => void }) { return <button className="text-button" onClick={onClick}>{children}<ArrowUpRight size={14}/></button>; }
export function RiskBadge({ risk }: { risk: string }) { return <span className={`badge ${risk.startsWith("High") ? "badge-red" : risk.startsWith("Moderate") ? "badge-amber" : "badge-green"}`}><i/>{risk}</span>; }
