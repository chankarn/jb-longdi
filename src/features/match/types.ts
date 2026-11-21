// Shared outfit model for renderer + match logic (docs/contracts/modules.d.ts "Piece").
export type Slot = 'top' | 'outer' | 'bottom' | 'shoes';
export const SLOT_ORDER: Slot[] = ['top', 'outer', 'bottom', 'shoes'];

export interface PieceColor { hex: string; isNeutral: boolean; nameTh?: string }
export interface Piece {
  slot: Slot; styleKey: string; isShorts: boolean; fitKey?: string | null; formality: number; label: string;
  primary: PieceColor; secondary?: PieceColor | null; pattern: string; material: string; trial: boolean;
}
export type Outfit = Partial<Record<Slot, Piece>>;

export const pieces = (o: Outfit): Piece[] => SLOT_ORDER.map((s) => o[s]).filter((p): p is Piece => !!p);
