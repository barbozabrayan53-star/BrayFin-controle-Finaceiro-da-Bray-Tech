import { useEffect, useState } from 'react';
import { Download, Gift, Instagram, MessageCircle, Save, ShieldCheck } from 'lucide-react';
import type { CurrencyCode, UserProfile } from '../../types';
import { BRAY_TECH_CONTACT, LIMITS } from '../../lib/constants';
import { formatMoneyDraftDisplay, parseFlexibleMoney, sanitizeMoneyDraft } from '../../lib/format';
import { BrayLogo } from '../BrayLogo';

interface AboutViewProps {
  profile: UserProfile;
  onSaveProfile: (updates: {
    displayName: string;
    currency: CurrencyCode;
    monthlyIncomeGoal: number;
    savingsRateTarget: number;
  }) => Promise<void>;
  onExportBackup: () => void;
}

export function AboutView({ profile, onSaveProfile, onExportBackup }: AboutViewProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [monthlyIncomeGoal, setMonthlyIncomeGoal] = useState(
    profile.monthlyIncomeGoal > 0 ? String(profile.monthlyIncomeGoal).replace('.', ',') : ''
  );
  const [savingsRateTarget, setSavingsRateTarget] = useState(String(profile.savingsRateTarget || 20));
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setCurrency(profile.currency);
    setMonthlyIncomeGoal(
      profile.monthlyIncomeGoal > 0 ? String(profile.monthlyIncomeGoal).replace('.', ',') : ''
    );
    setSavingsRateTarget(String(profile.savingsRateTarget || 20));
  }, [profile.displayName, profile.currency, profile.monthlyIncomeGoal, profile.savingsRateTarget]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const parsedGoal = monthlyIncomeGoal.trim() ? parseFlexibleMoney(monthlyIncomeGoal) : 0;
      const safeGoal = Number.isFinite(parsedGoal) && parsedGoal >= 0 ? Math.min(LIMITS.maxMoney, parsedGoal) : 0;
      await onSaveProfile({
        displayName: displayName.trim().slice(0, LIMITS.displayName) || profile.displayName,
        currency,
        monthlyIncomeGoal: safeGoal,
        savingsRateTarget: Math.max(0, Math.min(100, Number(savingsRateTarget) || 0)),
      });
      setFeedback('Preferências salvas com sucesso.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* User Preferences */}
      <form
        onSubmit={handleSave}
        className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1A2847] pb-4">
          <div>
            <h2 className="text-lg font-bold text-white">Preferências da conta</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Personalize moeda, nome de exibição e metas gerais do seu painel.
            </p>
          </div>
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#1A2847] hover:border-[#00C8FF]/50 text-xs font-medium text-slate-200 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar backup JSON
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Nome de exibição</span>
            <input
              type="text"
              value={displayName}
              maxLength={LIMITS.displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white focus:outline-none focus:border-[#00C8FF]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Moeda padrão</span>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white focus:outline-none focus:border-[#00C8FF]"
            >
              <option value="BRL">Real Brasileiro (R$)</option>
              <option value="USD">Dólar Americano ($)</option>
              <option value="EUR">Euro (€)</option>
              <option value="GBP">Libra Esterlina (£)</option>
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Meta de receita mensal</span>
            <input
              type="text"
              inputMode="decimal"
              value={monthlyIncomeGoal === '0' || !monthlyIncomeGoal ? '' : formatMoneyDraftDisplay(monthlyIncomeGoal)}
              onChange={(e) => setMonthlyIncomeGoal((prev) => sanitizeMoneyDraft(e.target.value, prev))}
              placeholder="0,00"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white font-mono focus:outline-none focus:border-[#00C8FF]"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Meta de economia mensal (%)</span>
            <input
              type="number"
              min="0"
              max="100"
              value={savingsRateTarget}
              onChange={(e) => setSavingsRateTarget(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#04070F] border border-[#1A2847] text-sm text-white font-mono focus:outline-none focus:border-[#00C8FF]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <p className="text-xs text-emerald-400">{feedback || ''}</p>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1D72FF] hover:bg-[#2D7FFF] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Salvando...' : 'Salvar preferências'}
          </button>
        </div>
      </form>

      {/* Bray Tech Brand Card — from presentation video, 100% FREE, no prices */}
      <div className="bg-[#0A1122] border border-[#1A2847] rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#1A2847]">
          <BrayLogo size={38} wordmark="Bray Tech" />
          <p className="text-xs text-[#00C8FF] font-medium">
            Criação de Sites, Sistemas e Aplicativos
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          <div className="space-y-3 text-sm text-slate-300 leading-relaxed">
            <h3 className="text-base font-bold text-white">Sobre o BrayFin</h3>
            <p>
              A <strong className="text-white">Bray Tech</strong> nasceu para impulsionar pessoas e
              negócios no digital com soluções práticas, rápidas e sob medida.
            </p>
            <p>
              O <strong className="text-white">BrayFin</strong> foi criado para ser{' '}
              <strong className="text-[#00C8FF]">totalmente gratuito para todos os usuários</strong>
              : sem planos de assinatura, sem preços escondidos e com todos os recursos financeiros
              liberados desde o primeiro acesso.
            </p>
            <div className="flex items-start gap-2.5 pt-2 text-xs text-slate-400">
              <Gift className="w-4 h-4 text-[#00C8FF] shrink-0 mt-0.5" />
              <span>
                100% gratuito · Sem mensalidade · Dados isolados e protegidos por conta Google.
              </span>
            </div>
          </div>

          <div className="space-y-2 divide-y divide-[#1A2847] text-sm">
            <h3 className="text-base font-bold text-white pb-2">Canais oficiais</h3>
            <a
              href={BRAY_TECH_CONTACT.whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-4 py-3 hover:text-[#00C8FF] transition-colors"
            >
              <span className="flex items-center gap-2.5 text-slate-300">
                <MessageCircle className="w-4 h-4 text-[#00C8FF]" />
                WhatsApp
              </span>
              <span className="font-mono text-white">{BRAY_TECH_CONTACT.whatsappDisplay}</span>
            </a>
            <div className="flex items-center justify-between gap-4 py-3">
              <span className="flex items-center gap-2.5 text-slate-300">
                <Instagram className="w-4 h-4 text-[#00C8FF]" />
                Instagram
              </span>
              <span className="text-white font-medium">{BRAY_TECH_CONTACT.instagram}</span>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <span className="flex items-center gap-2.5 text-slate-300">
                <ShieldCheck className="w-4 h-4 text-[#00C8FF]" />
                Facebook
              </span>
              <span className="text-white font-medium text-right">{BRAY_TECH_CONTACT.facebook}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
