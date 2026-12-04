// Public entry of the 3D avatar. Nothing here imports three: the stage chunk loads only in 3D mode (US-39 AC5).
export { AvatarView } from './AvatarView';
export { ModeSwitch } from './ModeSwitch';
export { useAvatarMode } from './mode';
export { useManifest } from './useManifest';
export { toCatalog3D, type Catalog3D } from './manifest';
export { toScene3D } from './scene';
