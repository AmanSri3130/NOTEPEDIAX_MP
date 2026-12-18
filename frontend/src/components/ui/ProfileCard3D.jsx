import { useRef, useState } from 'react';
import { Camera, Check, Trash2, Upload, Sparkles, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import './ProfileCard3D.css';

const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
const MAX_BYTES = 2 * 1024 * 1024; // 2 MB

export default function ProfileCard3D({ xp = 0, level = 1 }) {
  const { user, updateAvatar } = useAuth();
  const wrapperRef = useRef(null);
  const fileInputRef = useRef(null);

  const [previewUrl, setPreviewUrl] = useState(null);
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const displayAvatar = previewUrl || user.avatarUrl || '';

  const handlePointerMove = (e) => {
    const el = wrapperRef.current;
    if (!el) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const rotateY = (x - 0.5) * 16;
    const rotateX = (0.5 - y) * 16;
    const dist = Math.hypot(x - 0.5, y - 0.5) * 2;

    el.style.setProperty('--pointer-x', `${(x * 100).toFixed(1)}%`);
    el.style.setProperty('--pointer-y', `${(y * 100).toFixed(1)}%`);
    el.style.setProperty('--pointer-from-center', dist.toFixed(3));
    el.style.setProperty('--rotate-x', `${rotateX.toFixed(2)}deg`);
    el.style.setProperty('--rotate-y', `${rotateY.toFixed(2)}deg`);
    el.style.setProperty('--card-opacity', '1');
  };

  const handlePointerLeave = () => {
    const el = wrapperRef.current;
    if (!el) return;
    el.style.setProperty('--rotate-x', '0deg');
    el.style.setProperty('--rotate-y', '0deg');
    el.style.setProperty('--card-opacity', '0');
  };

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      toast.error('Unsupported file type. Please choose PNG, JPG, or WebP.');
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error('Image exceeds 2 MB limit.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setPreviewUrl(String(reader.result));
    };
    reader.readAsDataURL(file);
  };

  const handleSaveAvatar = async () => {
    if (!previewUrl) return;
    setSaving(true);
    const res = await updateAvatar(previewUrl);
    setSaving(false);
    if (res.success) {
      setPreviewUrl(null);
      toast.success('Profile picture saved!');
    }
  };

  const handleRemoveAvatar = async () => {
    setSaving(true);
    const res = await updateAvatar('');
    setSaving(false);
    if (res.success) {
      setPreviewUrl(null);
      toast.success('Profile picture removed.');
    }
  };

  return (
    <div
      ref={wrapperRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="pc3d-wrapper w-full"
    >
      <div className="pc3d-card rounded-3xl border border-brand-border bg-gradient-to-br from-brand-card via-brand-card to-brand-primary/10 p-5 shadow-md overflow-hidden">
        <div className="pc3d-holo" />
        <div className="pc3d-glare" />

        <div className="relative z-10 flex flex-col sm:flex-row items-center gap-5">
          {/* Avatar */}
          <div className="relative shrink-0">
            <div className="h-20 w-20 rounded-2xl overflow-hidden border-2 border-brand-primary/40 bg-gradient-to-tr from-brand-primary to-brand-orange flex items-center justify-center text-white text-2xl font-extrabold shadow-md">
              {displayAvatar ? (
                <img
                  src={displayAvatar}
                  alt={user.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                user.name?.charAt(0)?.toUpperCase() || 'N'
              )}
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Upload profile image"
              title="Upload or replace profile image"
              className="absolute -bottom-1.5 -right-1.5 h-7 w-7 rounded-full bg-brand-primary text-white flex items-center justify-center shadow-md hover:bg-brand-primary-dark transition-colors cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileSelect}
              className="hidden"
            />
          </div>

          {/* Info & Controls */}
          <div className="flex-1 text-center sm:text-left min-w-0">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <h3 className="font-display text-base font-extrabold text-brand-text truncate">
                {user.name}
              </h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-primary/10 border border-brand-primary/20 px-2.5 py-0.5 text-[10px] font-bold uppercase text-brand-primary">
                <Sparkles className="h-3 w-3 text-brand-orange" />
                {user.role?.replace('_', ' ')}
              </span>
            </div>
            <p className="text-xs text-brand-muted truncate mt-0.5">{user.email}</p>
            <p className="text-[11px] font-mono font-bold text-brand-primary mt-1">
              Level {level} • {xp} XP
            </p>

            {/* Upload / Preview / Remove Actions */}
            <div className="mt-3 flex flex-wrap items-center justify-center sm:justify-start gap-2">
              {previewUrl ? (
                <>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveAvatar}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 text-white px-3 py-1.5 text-[11px] font-bold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {saving ? 'Saving...' : 'Save Preview'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewUrl(null)}
                    className="inline-flex items-center gap-1 rounded-xl border border-brand-border px-3 py-1.5 text-[11px] font-bold text-brand-muted hover:text-brand-text cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-xl border border-brand-border bg-brand-base/70 px-3 py-1.5 text-[11px] font-bold text-brand-text hover:border-brand-primary/50 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5 text-brand-primary" />
                    {user.avatarUrl ? 'Replace Photo' : 'Upload Photo'}
                  </button>
                  {user.avatarUrl && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={handleRemoveAvatar}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-1.5 text-[11px] font-bold text-red-500 hover:bg-red-500/20 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
