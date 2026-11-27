import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Download,
  Database,
  Search,
  Lock,
  KeyRound,
  LogOut,
  Trash2,
  Plus,
  UsersRound,
  Gift,
  MessageSquareHeart,
  Link2,
  ArrowLeft,
  Pencil,
} from 'lucide-react';
import initSqlJs, { Database as SqlJsDatabase } from 'sql.js';
import {
  exportAdminDatabase,
  addGuest,
  getAdminDatabase,
  ApiError,
  deleteAdminRecord,
  deleteAllAdminData,
  GiftRecord,
  GuestRecord,
  importLegacyDatabase,
  loginAdmin,
  logoutAdmin,
  updateGuest,
  WishRecord,
  GUEST_HONORIFICS,
  formatGuestName,
} from '../lib/sqlite';

function parseLegacyBank(value: unknown): GiftRecord['bank'] {
  if (value === 'ABA' || value === 'ACLEDA') return value;
  throw new Error('The SQLite backup contains an invalid bank.');
}

function parseLegacyCurrency(value: unknown): GiftRecord['currency'] {
  if (value === 'USD' || value === 'KHR') return value;
  throw new Error('The SQLite backup contains an invalid currency.');
}

function csvCell(value: unknown): string {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

interface AdminGuestListModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenInviteGenerator?: (guestName?: string, guestId?: number) => void;
  pageMode?: boolean;
}

export const AdminGuestListModal: React.FC<AdminGuestListModalProps> = ({
  isOpen,
  onClose,
  onOpenInviteGenerator,
  pageMode = false,
}) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [checkingSession, setCheckingSession] = useState<boolean>(false);
  const [pinInput, setPinInput] = useState<string>('');
  const [pinError, setPinError] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'guests' | 'gifts' | 'wishes'>('guests');
  const [gifts, setGifts] = useState<GiftRecord[]>([]);
  const [wishes, setWishes] = useState<WishRecord[]>([]);
  const [guests, setGuests] = useState<GuestRecord[]>([]);
  const [guestForm, setGuestForm] = useState({
    name: '',
    honorific: '',
    phone: '',
    party_size: 1,
    notes: '',
  });
  const [editingGuestId, setEditingGuestId] = useState<number | null>(null);
  const [guestDialogOpen, setGuestDialogOpen] = useState<boolean>(false);
  const [search, setSearch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [adminError, setAdminError] = useState<string>('');
  const [importing, setImporting] = useState<boolean>(false);
  const [deleting, setDeleting] = useState<boolean>(false);
  const [adminNotice, setAdminNotice] = useState<string>('');
  const guestNameInputRef = useRef<HTMLInputElement>(null);

  const handleClose = () => {
    setAdminError('');
    setAdminNotice('');
    onClose();
  };

  const handleOpenInviteGenerator = (guestName?: string, guestId?: number) => {
    if (!isAuthenticated || !onOpenInviteGenerator) return;
    onOpenInviteGenerator(guestName, guestId);
  };

  const handleStartGuestCreation = () => {
    setEditingGuestId(null);
    setGuestForm({ name: '', honorific: '', phone: '', party_size: 1, notes: '' });
    setAdminError('');
    setGuestDialogOpen(true);
    setActiveTab('guests');
    window.setTimeout(() => guestNameInputRef.current?.focus(), 0);
  };

  const handleEditGuest = (guest: GuestRecord) => {
    setEditingGuestId(guest.id);
    setGuestForm({
      name: guest.name,
      honorific: guest.honorific,
      phone: guest.phone,
      party_size: guest.party_size,
      notes: guest.notes,
    });
    setAdminError('');
    setGuestDialogOpen(true);
    setActiveTab('guests');
    window.setTimeout(() => guestNameInputRef.current?.focus(), 0);
  };

  const handleCancelGuestEdit = () => {
    setEditingGuestId(null);
    setGuestForm({ name: '', honorific: '', phone: '', party_size: 1, notes: '' });
    setGuestDialogOpen(false);
    setAdminError('');
  };

  const handleLogout = async () => {
    try {
      await logoutAdmin();
      setIsAuthenticated(false);
      setPinInput('');
      setPinError('');
      setAdminError('');
    } catch (err) {
      console.error('Failed to end admin session:', err);
      setAdminError('មិនអាចចេញពី Admin បានទេ។ សូមព្យាយាមម្ដងទៀត។');
    }
  };

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await loginAdmin(pinInput);
      setIsAuthenticated(true);
      setPinError('');
    } catch (err) {
      setPinError(err instanceof Error ? err.message : 'មិនអាចចូល Admin បានទេ។ សូមព្យាយាមម្ដងទៀត។');
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    if (isAuthenticated) {
      void loadData();
      return;
    }

    let cancelled = false;
    setCheckingSession(true);
    getAdminDatabase()
      .then(() => {
        if (!cancelled) setIsAuthenticated(true);
      })
      .catch(err => {
        if (cancelled) return;
        if (!(err instanceof ApiError && err.status === 401)) {
          console.error('Failed to restore admin session:', err);
          setAdminError('មិនអាចផ្ទៀងផ្ទាត់សម័យ Admin បានទេ។ សូមព្យាយាមម្ដងទៀត។');
        }
      })
      .finally(() => {
        if (!cancelled) setCheckingSession(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, isAuthenticated]);

  const loadData = async () => {
    setLoading(true);
    setAdminError('');
    try {
      const data = await getAdminDatabase();
      setGifts(data.gifts);
      setWishes(data.wishes);
      setGuests(data.guests);
    } catch (err) {
      console.error('Failed to load admin data:', err);
      if (err instanceof ApiError && err.status === 401) {
        setIsAuthenticated(false);
        setPinInput('');
        setPinError('សម័យ Admin បានផុតកំណត់។ សូមបញ្ចូល PIN ម្ដងទៀត។');
      } else {
        setAdminError('មិនអាចផ្ទុកទិន្នន័យបានទេ។ សូមពិនិត្យការកំណត់ database ហើយព្យាយាមម្ដងទៀត។');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadBackup = async () => {
    try {
      const data = await exportAdminDatabase();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `wedding_database_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to export database backup:', err);
      setAdminError('មិនអាចទាញយកទិន្នន័យបានទេ។ សូមព្យាយាមម្ដងទៀត។');
    }
  };

  const handleDeleteRecord = async (type: 'gifts' | 'wishes' | 'guests', id: number, name: string) => {
    const recordType = type === 'gifts' ? 'ចំណងដៃ' : type === 'wishes' ? 'សារជូនពរ' : 'បញ្ជីភ្ញៀវ';
    if (!window.confirm(`តើអ្នកប្រាកដថាចង់លុប ${recordType} របស់ ${name} មែនទេ? ការលុបនេះមិនអាចត្រឡប់វិញបានទេ។`)) return;

    setDeleting(true);
    setAdminError('');
    setAdminNotice('');
    try {
      await deleteAdminRecord(type, id);
      if (type === 'guests' && editingGuestId === id) handleCancelGuestEdit();
      setAdminNotice(`បានលុប${recordType}របស់ ${name} រួចរាល់។`);
      await loadData();
    } catch (err) {
      console.error('Failed to delete admin record:', err);
      setAdminError('មិនអាចលុបទិន្នន័យបានទេ។ សូមព្យាយាមម្ដងទៀត។');
    } finally {
      setDeleting(false);
    }
  };

  const handleAddGuest = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setDeleting(true);
    setAdminError('');
    setAdminNotice('');
    const savedGuestName = formatGuestName(guestForm);
    const wasEditing = editingGuestId !== null;
    try {
      let guestId: number | null = editingGuestId;
      if (editingGuestId !== null) {
        await updateGuest(editingGuestId, guestForm);
      } else {
        guestId = await addGuest(guestForm);
      }
      setGuestForm({ name: '', honorific: '', phone: '', party_size: 1, notes: '' });
      setEditingGuestId(null);
      setGuestDialogOpen(false);
      setAdminNotice(wasEditing
        ? `បានកែប្រែកំណត់ត្រាភ្ញៀវ ${savedGuestName} រួចរាល់។`
        : `បានរក្សាទុកកំណត់ត្រាភ្ញៀវ ${savedGuestName} រួចរាល់។`);
      await loadData();
      if (!wasEditing && guestId !== null) {
        handleOpenInviteGenerator(savedGuestName, guestId);
      }
    } catch (err) {
      console.error('Failed to add guest record:', err);
      setAdminError('មិនអាចរក្សាទុកកំណត់ត្រាភ្ញៀវបានទេ។ សូមព្យាយាមម្ដងទៀត។');
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteAllData = async () => {
    const total = gifts.length + wishes.length;
    if (total === 0) return;
    if (!window.confirm(`តើអ្នកប្រាកដថាចង់លុបទិន្នន័យចំណងដៃ និងសារជូនពរទាំង ${total} កំណត់ត្រាមែនទេ? ការលុបនេះមិនអាចត្រឡប់វិញបានទេ។`)) return;

    setDeleting(true);
    setAdminError('');
    setAdminNotice('');
    try {
      const deleted = await deleteAllAdminData();
      setAdminNotice(`បានលុបទិន្នន័យចំណងដៃ ${deleted.gifts} និងសារជូនពរ ${deleted.wishes} កំណត់ត្រារួចរាល់។`);
      await loadData();
    } catch (err) {
      console.error('Failed to clear admin data:', err);
      setAdminError('មិនអាចលុបទិន្នន័យទាំងអស់បានទេ។ សូមព្យាយាមម្ដងទៀត។');
    } finally {
      setDeleting(false);
    }
  };

  const handleImportLegacyDatabase = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = '';
    if (!file) return;
    if (!window.confirm('នាំចូល backup បានតែមួយដង ហើយទិន្នន័យ RSVP ចាស់នឹងមិនត្រូវបាននាំចូលទេ។ តើបន្តទេ?')) return;

    setImporting(true);
    setAdminError('');
    setAdminNotice('');
    let legacyDb: SqlJsDatabase | null = null;
    try {
      const SQL = await initSqlJs({ locateFile: () => '/sql-wasm.wasm' });
      legacyDb = new SQL.Database(new Uint8Array(await file.arrayBuffer()));
      const readTable = (sql: string): unknown[][] => {
        const result = legacyDb?.exec(sql);
        return result?.[0]?.values ?? [];
      };
      const data = {
        gifts: readTable(
          'SELECT id, sender_name, bank, amount, currency, wish_message, created_at FROM gifts ORDER BY id',
        ).map(([id, senderName, bank, amount, currency, wishMessage, createdAt]) => ({
          id: Number(id),
          sender_name: String(senderName ?? ''),
          bank: parseLegacyBank(bank),
          amount: Number(amount ?? 0),
          currency: parseLegacyCurrency(currency),
          wish_message: String(wishMessage ?? ''),
          created_at: String(createdAt ?? ''),
        })),
        wishes: readTable(
          'SELECT id, sender_name, relationship, message, hearts, created_at FROM wishes ORDER BY id',
        ).map(([id, senderName, relationship, message, hearts, createdAt]) => ({
          id: Number(id),
          sender_name: String(senderName ?? ''),
          relationship: String(relationship ?? ''),
          message: String(message ?? ''),
          hearts: Number(hearts),
          created_at: String(createdAt ?? ''),
        })),
      };
      await importLegacyDatabase(data);
      setAdminNotice('បាននាំចូលទិន្នន័យចាស់រួចរាល់។');
      await loadData();
    } catch (err) {
      console.error('Failed to import the legacy SQLite database:', err);
      setAdminError(
        err instanceof Error
          ? err.message
          : 'មិនអាចនាំចូលទិន្នន័យចាស់បានទេ។ សូមពិនិត្យឯកសារ SQLite និងព្យាយាមម្ដងទៀត។',
      );
    } finally {
      legacyDb?.close();
      setImporting(false);
    }
  };

  const handleExportCSV = () => {
    if (activeTab === 'gifts') {
      const header = 'ID,ឈ្មោះអ្នកជូន,ធនាគារ,ចំនួនទឹកប្រាក់,រូបិយប័ណ្ណ,ពាក្យជូនពរ,កាលបរិច្ឆេទ\n';
      const rows = gifts.map(g =>
        [g.id, g.sender_name, g.bank, g.amount || '', g.currency, g.wish_message, g.created_at].map(csvCell).join(',')
      ).join('\n');
      const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `wedding_gifts_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } else if (activeTab === 'wishes') {
      const header = 'ID,ឈ្មោះអ្នកជូនពរ,ទំនាក់ទំនង,សារ,បេះដូង,កាលបរិច្ឆេទ\n';
      const rows = wishes.map(w =>
        [w.id, w.sender_name, w.relationship, w.message, w.hearts, w.created_at].map(csvCell).join(',')
      ).join('\n');
      const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `wedding_wishes_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } else {
      const header = 'ID,ឈ្មោះភ្ញៀវ,គោរមងារ,ទូរស័ព្ទ,ចំនួនភ្ញៀវ,កំណត់ចំណាំ,កាលបរិច្ឆេទ\n';
      const rows = guests.map(guest =>
        [guest.id, guest.name, guest.honorific, guest.phone, guest.party_size, guest.notes, guest.created_at].map(csvCell).join(',')
      ).join('\n');
      const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `wedding_guests_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }
  };

  if (!isOpen) return null;

  if (!isAuthenticated) {
    return (
      <div className={pageMode
        ? 'min-h-screen bg-[#f7f5ef] flex items-center justify-center p-4'
        : 'fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4'}>
        <div className="bg-white rounded-3xl max-w-sm w-full p-6 sm:p-8 shadow-2xl border border-stone-200 text-center relative">
          <button
            onClick={handleClose}
            type="button"
            className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-stone-100 text-stone-500"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-800 mx-auto flex items-center justify-center mb-3 border border-amber-300">
            <Lock className="w-6 h-6 text-amber-700" />
          </div>

          <h3 className="text-lg font-bold text-amber-950 font-khmer-title">
            ផ្ទាំងគ្រប់គ្រងម្ចាស់ដើមការ
          </h3>
          <p className="text-xs text-stone-500 mt-1 mb-5">
            {checkingSession
              ? 'កំពុងផ្ទៀងផ្ទាត់សម័យ Admin...'
                : 'សូមបញ្ចូល PIN ដើម្បីគ្រប់គ្រងបញ្ជីភ្ញៀវ ចំណងដៃ និងសារជូនពរ។ ការចូលនឹងត្រូវចងចាំក្នុង browser នេះ រហូតដល់ចេញពី Admin។'}
          </p>

          {adminError && (
            <p role="alert" className="text-xs text-rose-600 mb-3">{adminError}</p>
          )}

          {!checkingSession && <form onSubmit={handleUnlock} className="space-y-3">
            <div className="relative">
              <input
                type="password"
                autoFocus
                value={pinInput}
                onChange={e => {
                  setPinInput(e.target.value);
                  setPinError('');
                }}
                placeholder="លេខកូដសម្ងាត់"
                className="w-full pl-10 pr-4 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-center text-sm font-cinzel font-bold tracking-widest focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <KeyRound className="w-4 h-4 text-stone-400 absolute left-3 top-3 pointer-events-none" />
            </div>

            {pinError && (
              <p className="text-xs text-rose-600 font-medium">
                {pinError}
              </p>
            )}

            <button
              type="submit"
              className="w-full py-2.5 bg-amber-700 hover:bg-amber-800 text-white rounded-xl text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              ដោះសោចូលមើល (Unlock)
            </button>
          </form>}

          <p className="text-[11px] text-stone-400 mt-4">
            សម្រាប់កូនកំលោះ ហេង គីមហ៊ & កូនក្រមុំសន ធារ៉ា
          </p>
        </div>
      </div>
    );
  }

  const filteredGifts = gifts.filter(g =>
    g.sender_name.toLowerCase().includes(search.toLowerCase())
  );
  const filteredWishes = wishes.filter(w =>
    w.sender_name.toLowerCase().includes(search.toLowerCase()) ||
    w.message.toLowerCase().includes(search.toLowerCase())
  );
  const filteredGuests = guests.filter(guest =>
    guest.name.toLowerCase().includes(search.toLowerCase()) ||
    guest.phone.toLowerCase().includes(search.toLowerCase()) ||
    guest.notes.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className={pageMode
      ? 'relative min-h-screen bg-gradient-to-br from-[#eef1e8] via-[#f7f6f0] to-[#f4efe6]'
      : 'fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5'}>
      {pageMode && (
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-gradient-to-b from-[#172d22] via-[#1f3528] to-[#14271d] text-white shadow-2xl lg:flex">
          <div className="border-b border-white/10 px-6 py-7">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-amber-200/15 bg-amber-300/10 text-amber-200">
                <Database className="h-5 w-5" />
              </span>
              <div>
                <p className="text-[9px] font-semibold uppercase tracking-[0.24em] text-amber-200/80">Wedding</p>
                <p className="mt-0.5 text-sm font-bold tracking-wide text-white">Admin Suite</p>
              </div>
            </div>
          </div>
          <div className="px-5 pb-2 pt-6 text-[9px] font-semibold uppercase tracking-[0.2em] text-white/40">
            Manage
          </div>
          <nav aria-label="Admin sections" className="space-y-1 px-3">
            <button
              onClick={() => setActiveTab('guests')}
              type="button"
              aria-current={activeTab === 'guests' ? 'page' : undefined}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${
                activeTab === 'guests'
                  ? 'bg-white/10 font-semibold text-white shadow-inner ring-1 ring-white/10'
                  : 'text-stone-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <UsersRound className={`h-4 w-4 ${activeTab === 'guests' ? 'text-amber-200' : 'text-stone-400'}`} />
              <span className="flex-1">Guests</span>
              <span className={`rounded-full px-2 py-0.5 text-[10px] ${activeTab === 'guests' ? 'bg-amber-200/10 text-amber-100' : 'bg-white/5 text-stone-400'}`}>{guests.length}</span>
            </button>
            <button
              onClick={() => setActiveTab('gifts')}
              type="button"
              aria-current={activeTab === 'gifts' ? 'page' : undefined}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${
                activeTab === 'gifts'
                  ? 'bg-white/10 font-semibold text-white shadow-inner ring-1 ring-white/10'
                  : 'text-stone-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <Gift className={`h-4 w-4 ${activeTab === 'gifts' ? 'text-amber-200' : 'text-stone-400'}`} />
              <span className="flex-1">Wedding gifts</span>
              <span className={`rounded-full px-2 py-0.5 text-[10px] ${activeTab === 'gifts' ? 'bg-amber-200/10 text-amber-100' : 'bg-white/5 text-stone-400'}`}>{gifts.length}</span>
            </button>
            <button
              onClick={() => setActiveTab('wishes')}
              type="button"
              aria-current={activeTab === 'wishes' ? 'page' : undefined}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${
                activeTab === 'wishes'
                  ? 'bg-white/10 font-semibold text-white shadow-inner ring-1 ring-white/10'
                  : 'text-stone-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <MessageSquareHeart className={`h-4 w-4 ${activeTab === 'wishes' ? 'text-amber-200' : 'text-stone-400'}`} />
              <span className="flex-1">Wedding wishes</span>
              <span className={`rounded-full px-2 py-0.5 text-[10px] ${activeTab === 'wishes' ? 'bg-amber-200/10 text-amber-100' : 'bg-white/5 text-stone-400'}`}>{wishes.length}</span>
            </button>
          </nav>
          <div className="mt-auto border-t border-white/10 p-4">
            <a
              href="/"
              className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-xs font-medium text-stone-300 transition hover:bg-white/5 hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to invitation
            </a>
            <p className="px-3 pt-3 text-[9px] tracking-wide text-white/30">WEDDING ADMINISTRATION</p>
          </div>
        </aside>
      )}
      <div className={pageMode
        ? 'min-h-screen w-full bg-transparent lg:ml-64 lg:w-auto'
        : 'bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-stone-200 overflow-hidden'}>
        {/* Header */}
        <div className={pageMode
          ? 'flex flex-wrap items-center justify-between gap-4 border-b border-stone-200/80 bg-white/85 px-5 py-4 text-stone-900 shadow-sm backdrop-blur sm:px-8 lg:px-10'
          : 'flex items-center justify-between px-6 py-4 border-b border-stone-200 bg-amber-50/50'}>
          <div className="flex items-center gap-4">
            <div className={pageMode
              ? 'hidden'
              : 'hidden'}>
              <Database className="h-5 w-5" />
            </div>
            <div>
              {pageMode && <p className="mb-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-emerald-800/60">Wedding administration / {activeTab}</p>}
              <h3 className={pageMode
                ? 'text-lg font-bold tracking-tight text-stone-900 sm:text-xl'
                : 'text-base sm:text-lg font-bold text-amber-950 font-khmer-title'}>
                {pageMode
                  ? activeTab === 'guests' ? 'Guest management' : activeTab === 'gifts' ? 'Wedding gifts' : 'Wedding wishes'
                  : 'ប្រព័ន្ធគ្រប់គ្រងភ្ញៀវ & SQLite Database'}
              </h3>
              <p className={pageMode ? 'mt-0.5 text-xs text-stone-500 sm:text-sm' : 'mt-0.5 text-xs text-stone-500'}>
                {pageMode
                  ? activeTab === 'guests' ? 'Manage your invited guests and invitation links.' : activeTab === 'gifts' ? 'Review and manage wedding gifts.' : 'Review wishes shared by your guests.'
                  : 'សម្រាប់ម្ចាស់ដើមការពិនិត្យទិន្នន័យភ្ញៀវ ចំណងដៃ និងសារជូនពរ'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {pageMode && (
              <a
                href="/"
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50 sm:text-sm"
              >
                <ArrowLeft className="h-4 w-4" />
                ទំព័រអញ្ជើញ
              </a>
            )}
            <button
              onClick={() => void handleLogout()}
              type="button"
              className={pageMode
                ? 'inline-flex items-center gap-1.5 rounded-xl bg-[#1f3528] px-3 py-2.5 text-xs text-white transition hover:bg-[#294634] sm:text-sm'
                : 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 text-xs text-stone-700 hover:bg-stone-100 transition-colors'}
            >
              <LogOut className="w-3.5 h-3.5" />
              ចេញពី Admin
            </button>
            {!pageMode && (
              <button
                onClick={handleClose}
                type="button"
                aria-label="បិទ"
                className="p-1.5 rounded-full hover:bg-stone-200 text-stone-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Subheader Toolbar */}
        {pageMode && (
          <div className="mx-auto grid w-full max-w-7xl grid-cols-1 gap-4 px-5 pt-7 sm:grid-cols-3 sm:px-8 lg:px-12">
            <div className="group flex min-h-28 w-full items-center gap-4 rounded-2xl border border-emerald-100/80 bg-white/90 p-5 shadow-[0_8px_24px_rgba(27,48,35,0.055)] transition hover:-translate-y-0.5 hover:shadow-md">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-50 to-emerald-100/70 text-emerald-800 ring-1 ring-emerald-800/5"><UsersRound className="h-5 w-5" /></span>
              <div><p className="text-xs font-medium text-stone-500">Guest records</p><p className="mt-0.5 text-3xl font-bold tracking-tight text-[#1f3528]">{guests.length}</p></div>
            </div>
            <div className="group flex min-h-28 w-full items-center gap-4 rounded-2xl border border-amber-100/90 bg-white/90 p-5 shadow-[0_8px_24px_rgba(27,48,35,0.055)] transition hover:-translate-y-0.5 hover:shadow-md">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-50 to-amber-100/70 text-amber-800 ring-1 ring-amber-800/5"><Gift className="h-5 w-5" /></span>
              <div><p className="text-xs font-medium text-stone-500">Wedding gifts</p><p className="mt-0.5 text-3xl font-bold tracking-tight text-[#1f3528]">{gifts.length}</p></div>
            </div>
            <div className="group flex min-h-28 w-full items-center gap-4 rounded-2xl border border-rose-100/90 bg-white/90 p-5 shadow-[0_8px_24px_rgba(27,48,35,0.055)] transition hover:-translate-y-0.5 hover:shadow-md">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-50 to-rose-100/70 text-rose-700 ring-1 ring-rose-700/5"><MessageSquareHeart className="h-5 w-5" /></span>
              <div><p className="text-xs font-medium text-stone-500">Wedding wishes</p><p className="mt-0.5 text-3xl font-bold tracking-tight text-[#1f3528]">{wishes.length}</p></div>
            </div>
          </div>
        )}

        <div className={pageMode
          ? 'mx-auto mt-5 w-full max-w-7xl px-5 sm:px-8 lg:px-12'
          : ''}>
        <div className={pageMode
          ? 'flex w-fit max-w-full flex-wrap items-center gap-4 rounded-2xl border border-emerald-950/10 bg-[#e8eee8] px-4 py-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_5px_18px_rgba(27,48,35,0.045)] sm:px-5'
          : 'flex flex-wrap items-center justify-between gap-3 px-6 py-3 border-b border-stone-200'}>
          {/* Tabs */}
          <div className={`flex flex-wrap gap-2 ${pageMode ? 'lg:hidden' : ''}`}>
            <button
              onClick={() => setActiveTab('guests')}
              type="button"
              className={`px-3 py-2 text-xs font-semibold rounded-xl transition-colors cursor-pointer ${
                activeTab === 'guests'
                  ? pageMode ? 'bg-[#1f3528] text-white shadow-md shadow-[#1f3528]/15' : 'bg-amber-700 text-white'
                  : pageMode ? 'bg-stone-100/80 text-stone-600 hover:bg-stone-200' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              ភ្ញៀវ ({guests.length})
            </button>
            <button
              onClick={() => setActiveTab('gifts')}
              type="button"
              className={`px-3 py-2 text-xs font-semibold rounded-xl transition-colors cursor-pointer ${
                activeTab === 'gifts'
                  ? pageMode ? 'bg-[#1f3528] text-white shadow-md shadow-[#1f3528]/15' : 'bg-amber-700 text-white'
                  : pageMode ? 'bg-stone-100/80 text-stone-600 hover:bg-stone-200' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              បញ្ជីចំណងដៃ ({gifts.length})
            </button>
            <button
              onClick={() => setActiveTab('wishes')}
              type="button"
              className={`px-3 py-2 text-xs font-semibold rounded-xl transition-colors cursor-pointer ${
                activeTab === 'wishes'
                  ? pageMode ? 'bg-[#1f3528] text-white shadow-md shadow-[#1f3528]/15' : 'bg-amber-700 text-white'
                  : pageMode ? 'bg-stone-100/80 text-stone-600 hover:bg-stone-200' : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              សារជូនពរ ({wishes.length})
            </button>
          </div>

          {/* Export & Actions */}
          <div className={pageMode
            ? 'flex max-w-full flex-wrap items-center gap-3'
            : 'flex flex-wrap items-center gap-2'}>
            {pageMode && (
              <div className="mr-2 min-w-36">
                <p className="text-xs font-bold tracking-wide text-[#1f3528]">Database tools</p>
                <p className="mt-0.5 text-[10px] text-stone-600">Backup, import or export records</p>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
            {onOpenInviteGenerator && !pageMode && (
              <button
                onClick={() => handleOpenInviteGenerator()}
                type="button"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                <span>បង្កើតlinkសម្រាប់ភ្ញៀវ</span>
              </button>
            )}
            <button
              onClick={handleDownloadBackup}
              type="button"
              className={pageMode
                ? 'inline-flex items-center gap-1.5 rounded-xl border border-amber-200/80 bg-white px-3.5 py-2.5 text-xs font-semibold text-amber-900 shadow-sm transition hover:border-amber-300 hover:bg-amber-50'
                : 'inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 rounded-lg text-xs font-medium transition-colors'}
            >
              <Download className="w-3.5 h-3.5 text-amber-700" />
              <span>ទាញយក Backup (.json)</span>
            </button>
            <label className={pageMode
              ? 'inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-stone-700 shadow-sm transition hover:border-stone-300 hover:bg-stone-50'
              : 'inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-stone-50 border border-stone-300 rounded-lg text-xs font-medium text-stone-700 transition-colors cursor-pointer'}>
              <input
              type="file"
              accept=".sqlite,.db,application/octet-stream"
              onChange={handleImportLegacyDatabase}
              disabled={importing}
              className="sr-only"
              />
              <span>{importing ? 'កំពុងនាំចូល...' : 'នាំចូល SQLite ចាស់'}</span>
            </label>
            <button
              onClick={handleExportCSV}
              type="button"
              className={pageMode
                ? 'inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-stone-700 shadow-sm transition hover:border-stone-300 hover:bg-stone-50'
                : 'inline-flex items-center gap-1.5 px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-lg text-xs font-medium transition-colors'}
            >
              <Download className="w-3.5 h-3.5" />
              <span>ទាញយកជា CSV</span>
            </button>
            <button
              onClick={() => void handleDeleteAllData()}
              type="button"
              disabled={deleting || gifts.length + wishes.length === 0}
              className={pageMode
                ? 'inline-flex items-center gap-1.5 rounded-xl border border-rose-200/80 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 shadow-sm transition hover:border-rose-300 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50'
                : 'inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 rounded-lg text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50'}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>លុបទិន្នន័យទាំងអស់</span>
            </button>
            </div>
          </div>
        </div>
        </div>

        {/* Search Bar */}
        <div className={pageMode
          ? 'mx-auto w-full max-w-7xl px-5 py-5 sm:px-8 lg:px-12'
          : 'px-6 py-2.5 bg-white border-b border-stone-100'}>
          <div className="flex items-center gap-3">
            <div className={pageMode ? 'relative max-w-xl flex-1' : 'relative flex-1'}>
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-stone-400 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="ស្វែងរកតាមឈ្មោះ..."
                className="w-full rounded-xl border border-stone-200/90 bg-white py-3 pl-11 pr-3 text-sm shadow-[0_3px_12px_rgba(27,48,35,0.035)] transition placeholder:text-stone-400 focus:border-emerald-800/30 focus:outline-none focus:ring-4 focus:ring-emerald-800/5"
              />
            </div>
            {activeTab === 'guests' && (
              <button
                onClick={handleStartGuestCreation}
                type="button"
                className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-[#1f3528] to-[#31533d] px-4 py-3 text-xs font-semibold text-white shadow-md shadow-[#1f3528]/15 transition hover:-translate-y-0.5 hover:shadow-lg sm:text-sm"
              >
                <Plus className="h-4 w-4" />
                បង្កើតភ្ញៀវ
              </button>
            )}
          </div>
        </div>

        {/* Table Content */}
        <div className={pageMode
          ? 'mx-auto w-full max-w-7xl flex-1 overflow-y-auto px-5 pb-10 sm:px-8 lg:px-12'
          : 'flex-1 overflow-y-auto p-4 sm:p-6'}>
          {adminNotice && (
            <div role="status" className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-center text-xs text-emerald-700">
              {adminNotice}
            </div>
          )}

          {loading ? (
            <div className="py-12 text-center text-xs text-stone-400">កំពុងទាញទិន្នន័យ...</div>
          ) : adminError ? (
            <div role="alert" className="py-12 text-center text-xs text-rose-600">
              {adminError}
              <button
                onClick={() => void loadData()}
                type="button"
                className="block mx-auto mt-3 px-3 py-1.5 rounded-lg border border-rose-200 hover:bg-rose-50"
              >
                ព្យាយាមម្ដងទៀត
              </button>
            </div>
          ) : activeTab === 'gifts' ? (
            filteredGifts.length === 0 ? (
              <div className="py-12 text-center text-xs text-stone-500">
                ពុំទាន់មានកំណត់ត្រាចំណងដៃនៅឡើយទេ។
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 text-stone-500 font-semibold">
                      <th className="py-2 px-3">#</th>
                      <th className="py-2 px-3">ឈ្មោះអ្នកជូន</th>
                      <th className="py-2 px-3">ធនាគារ</th>
                      <th className="py-2 px-3">ចំនួនទឹកប្រាក់</th>
                      <th className="py-2 px-3">ពាក្យជូនពរ</th>
                      <th className="py-2 px-3">កាលបរិច្ឆេទ</th>
                      <th className="py-2 px-3">សកម្មភាព</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {filteredGifts.map(gift => (
                      <tr key={gift.id} className="hover:bg-stone-50">
                        <td className="py-2.5 px-3 font-cinzel text-stone-400">{gift.id}</td>
                        <td className="py-2.5 px-3 font-bold text-stone-900">{gift.sender_name}</td>
                        <td className="py-2.5 px-3 font-semibold text-stone-700">{gift.bank}</td>
                        <td className="py-2.5 px-3 font-cinzel font-bold text-amber-900">
                          {gift.amount ? `${gift.currency === 'USD' ? '$' : ''}${gift.amount} ${gift.currency === 'KHR' ? '៛' : ''}` : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-stone-600 max-w-sm truncate" title={gift.wish_message}>
                          {gift.wish_message || '-'}
                        </td>
                        <td className="py-2.5 px-3 font-cinzel text-stone-400 whitespace-nowrap">
                          {gift.created_at.split(' ')[0]}
                        </td>
                        <td className="py-2.5 px-3">
                          <button
                            onClick={() => void handleDeleteRecord('gifts', gift.id, gift.sender_name)}
                            type="button"
                            disabled={deleting}
                            aria-label={`លុបចំណងដៃរបស់ ${gift.sender_name}`}
                            title="លុបកំណត់ត្រានេះ"
                            className="rounded-md p-1.5 text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : activeTab === 'wishes' ? (
            filteredWishes.length === 0 ? (
              <div className="py-12 text-center text-xs text-stone-500">
                មិនទាន់មានសារជូនពរនៅឡើយទេ។
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 text-stone-500 font-semibold">
                      <th className="py-2 px-3">#</th>
                      <th className="py-2 px-3">ឈ្មោះអ្នកជូនពរ</th>
                      <th className="py-2 px-3">ទំនាក់ទំនង</th>
                      <th className="py-2 px-3">សារជូនពរ</th>
                      <th className="py-2 px-3">បេះដូង</th>
                      <th className="py-2 px-3">កាលបរិច្ឆេទ</th>
                      <th className="py-2 px-3">សកម្មភាព</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {filteredWishes.map(wish => (
                      <tr key={wish.id} className="hover:bg-stone-50">
                        <td className="py-2.5 px-3 font-cinzel text-stone-400">{wish.id}</td>
                        <td className="py-2.5 px-3 font-bold text-stone-900">{wish.sender_name}</td>
                        <td className="py-2.5 px-3 text-stone-600">{wish.relationship}</td>
                        <td className="py-2.5 px-3 text-stone-600 max-w-sm truncate" title={wish.message}>
                          {wish.message}
                        </td>
                        <td className="py-2.5 px-3 font-cinzel text-rose-600">{wish.hearts}</td>
                        <td className="py-2.5 px-3 font-cinzel text-stone-400 whitespace-nowrap">
                          {wish.created_at.split(' ')[0]}
                        </td>
                        <td className="py-2.5 px-3">
                          <button
                            onClick={() => void handleDeleteRecord('wishes', wish.id, wish.sender_name)}
                            type="button"
                            disabled={deleting}
                            aria-label={`លុបសារជូនពររបស់ ${wish.sender_name}`}
                            title="លុបកំណត់ត្រានេះ"
                            className="rounded-md p-1.5 text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : (
            <section className="overflow-hidden rounded-2xl border border-stone-200/80 bg-white shadow-[0_8px_28px_rgba(27,48,35,0.055)]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 px-5 py-4 sm:px-6">
                <div>
                  <h2 className="text-sm font-bold text-stone-800">Guest directory</h2>
                  <p className="mt-1 text-[11px] text-stone-500">Manage your invited guests and their invitation links.</p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-900 ring-1 ring-emerald-800/10">
                  <UsersRound className="h-3.5 w-3.5" />
                  {filteredGuests.length} guests
                </span>
              </div>
              {filteredGuests.length === 0 ? (
                <div className="flex flex-col items-center px-5 py-12 text-center">
                  <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-100 text-stone-500">
                    <UsersRound className="h-5 w-5" />
                  </span>
                  <p className="text-sm font-semibold text-stone-700">
                    {guests.length === 0 ? 'មិនទាន់មានកំណត់ត្រាភ្ញៀវនៅឡើយទេ។' : 'រកមិនឃើញភ្ញៀវដែលត្រូវនឹងការស្វែងរកទេ។'}
                  </p>
                  <p className="mt-1 text-xs text-stone-500">
                    {guests.length === 0 ? 'ចុច “បង្កើតភ្ញៀវ” ដើម្បីបន្ថែមភ្ញៀវដំបូង។' : 'សាកល្បងស្វែងរកដោយប្រើឈ្មោះ ឬលេខទូរស័ព្ទផ្សេង។'}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-stone-200 bg-stone-50/80 font-semibold text-stone-500">
                        <th className="whitespace-nowrap px-4 py-3">#</th>
                        <th className="whitespace-nowrap px-4 py-3">ឈ្មោះភ្ញៀវ</th>
                        <th className="whitespace-nowrap px-4 py-3">គោរមងារ</th>
                        <th className="whitespace-nowrap px-4 py-3">ទូរស័ព្ទ</th>
                        <th className="whitespace-nowrap px-4 py-3">ចំនួនភ្ញៀវ</th>
                        <th className="whitespace-nowrap px-4 py-3">កំណត់ចំណាំ</th>
                        <th className="whitespace-nowrap px-4 py-3">កាលបរិច្ឆេទ</th>
                        <th className="whitespace-nowrap px-4 py-3">សកម្មភាព</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100/80">
                      {filteredGuests.map(guest => (
                        <tr key={guest.id} className="transition-colors hover:bg-emerald-50/40">
                          <td className="px-4 py-3 font-cinzel text-stone-400">{guest.id}</td>
                          <td className="px-4 py-3 font-semibold text-stone-900">{guest.name}</td>
                          <td className="px-4 py-3 text-stone-600">{guest.honorific || '-'}</td>
                          <td className="px-4 py-3 text-stone-600">{guest.phone || '-'}</td>
                          <td className="px-4 py-3 text-stone-600">{guest.party_size}</td>
                          <td className="max-w-xs truncate px-4 py-3 text-stone-600" title={guest.notes}>{guest.notes || '-'}</td>
                          <td className="whitespace-nowrap px-4 py-3 font-cinzel text-stone-400">{guest.created_at.split(' ')[0]}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => handleOpenInviteGenerator(formatGuestName(guest), guest.id)}
                                type="button"
                                disabled={deleting}
                                aria-label={`បង្កើតតំណអញ្ជើញម្ដងទៀតសម្រាប់ ${guest.name}`}
                                title="បើកតំណអញ្ជើញម្ដងទៀត"
                                className="rounded-md p-1.5 text-amber-700 hover:bg-amber-50 disabled:opacity-50"
                              >
                                <Link2 className="h-4 w-4" />
                              </button>
                              <button
                                onClick={() => handleEditGuest(guest)}
                                type="button"
                                disabled={deleting}
                                aria-label={`កែប្រែព័ត៌មាន ${guest.name}`}
                                title="កែប្រែភ្ញៀវ"
                                className="rounded-md p-1.5 text-stone-600 hover:bg-stone-100 disabled:opacity-50"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                            <button
                              onClick={() => void handleDeleteRecord('guests', guest.id, guest.name)}
                              type="button"
                              disabled={deleting}
                              aria-label={`លុបកំណត់ត្រាភ្ញៀវ ${guest.name}`}
                              className="rounded-md p-1.5 text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
      {guestDialogOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          onClick={handleCancelGuestEdit}
          onKeyDown={event => {
            if (event.key === 'Escape') handleCancelGuestEdit();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="guest-dialog-title"
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl"
            onClick={event => event.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-stone-100 px-5 py-4 sm:px-6">
              <div>
                <h2 id="guest-dialog-title" className="text-lg font-bold text-stone-900">
                  {editingGuestId === null ? 'បន្ថែមភ្ញៀវថ្មី' : 'កែប្រែព័ត៌មានភ្ញៀវ'}
                </h2>
                <p className="mt-1 text-xs text-stone-500">
                  {editingGuestId === null
                    ? 'បញ្ចូលព័ត៌មានភ្ញៀវ រួចរក្សាទុកដើម្បីបង្កើតតំណអញ្ជើញ។'
                    : 'កែប្រែព័ត៌មានភ្ញៀវ ហើយរក្សាទុកការផ្លាស់ប្តូរ។'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCancelGuestEdit}
                aria-label="បិទប្រអប់"
                className="rounded-lg p-2 text-stone-500 transition hover:bg-stone-100 hover:text-stone-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleAddGuest} className="space-y-4 p-5 sm:p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5 text-xs font-medium text-stone-700">
                  <span>ឈ្មោះភ្ញៀវ *</span>
                  <input
                    ref={guestNameInputRef}
                    required
                    maxLength={120}
                    autoComplete="name"
                    value={guestForm.name}
                    onChange={event => setGuestForm(current => ({ ...current, name: event.target.value }))}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                </label>
                <label className="space-y-1.5 text-xs font-medium text-stone-700">
                  <span>គោរមងារ</span>
                  <select
                    value={guestForm.honorific}
                    onChange={event => setGuestForm(current => ({ ...current, honorific: event.target.value }))}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                  >
                    {GUEST_HONORIFICS.map(honorific => (
                      <option key={honorific.value || 'none'} value={honorific.value}>
                        {honorific.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1.5 text-xs font-medium text-stone-700">
                  <span>លេខទូរស័ព្ទ</span>
                  <input
                    type="tel"
                    maxLength={40}
                    autoComplete="tel"
                    value={guestForm.phone}
                    onChange={event => setGuestForm(current => ({ ...current, phone: event.target.value }))}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                </label>
                <label className="space-y-1.5 text-xs font-medium text-stone-700">
                  <span>ចំនួនភ្ញៀវ *</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    required
                    value={guestForm.party_size}
                    onChange={event => setGuestForm(current => ({ ...current, party_size: Number(event.target.value) }))}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                </label>
                <label className="space-y-1.5 text-xs font-medium text-stone-700 sm:col-span-2">
                  <span>កំណត់ចំណាំ</span>
                  <textarea
                    maxLength={1000}
                    rows={3}
                    value={guestForm.notes}
                    onChange={event => setGuestForm(current => ({ ...current, notes: event.target.value }))}
                    className="w-full resize-y rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                </label>
              </div>
              {adminError && (
                <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {adminError}
                </p>
              )}
              <div className="flex justify-end gap-2 border-t border-stone-100 pt-4">
                <button
                  type="button"
                  onClick={handleCancelGuestEdit}
                  disabled={deleting}
                  className="rounded-lg border border-stone-300 px-4 py-2.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-50 disabled:opacity-50"
                >
                  បោះបង់
                </button>
                <button
                  type="submit"
                  disabled={deleting || !guestForm.name.trim() || guestForm.party_size < 1 || guestForm.party_size > 100}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1f3528] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#294634] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {editingGuestId === null
                    ? <Plus className="h-4 w-4" />
                    : <Pencil className="h-4 w-4" />}
                  {deleting ? 'កំពុងរក្សាទុក...' : editingGuestId === null ? 'រក្សាទុក និងបង្កើត Link' : 'រក្សាទុកការកែប្រែ'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};
