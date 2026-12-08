import { useState } from 'react';
import { BookOpen, RotateCcw } from 'lucide-react';
import { ROSTER } from '../game/constants';
import { getRivalStoryByKey } from '../game/story';
import type { RivalryJournalMap } from '../game/types';

interface RivalryJournalSidebarProps {
  journal: RivalryJournalMap;
  selectedRivalKey: string;
  activeRivalKey: string;
  currentLevel: number;
  onSelectRival: (rivalKey: string) => void;
  onResetJournal: () => void;
}

export function RivalryJournalSidebar({
  journal,
  selectedRivalKey,
  activeRivalKey,
  currentLevel,
  onSelectRival,
  onResetJournal,
}: RivalryJournalSidebarProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  const totalWins = Object.values(journal).reduce((acc, r) => acc + r.wins, 0);
  const totalLosses = Object.values(journal).reduce(
    (acc, r) => acc + r.losses,
    0
  );
  const totalBouts = totalWins + totalLosses;

  const activeRoster =
    ROSTER.find((r) => r.name === selectedRivalKey) ?? ROSTER[0];
  const record = journal[activeRoster.name] ?? {
    rivalKey: activeRoster.name,
    wins: 0,
    losses: 0,
    koWins: 0,
    decisionWins: 0,
    bestFinishRound: null,
    encountered: false,
    logs: [],
  };
  const narrative = getRivalStoryByKey(activeRoster.name);

  let rivalryMomentum = 'Belum pernah bertemu di atas ring.';
  if (record.wins > 0 && record.losses === 0) {
    rivalryMomentum =
      record.rivalKey === 'Ricardo Champ'
        ? 'Kau mematahkan rekor tak terkalahkan sang juara dunia.'
        : `Dominasi penuh (${record.wins} kemenangan beruntun tanpa kalah).`;
  } else if (record.wins > 0 && record.losses > 0) {
    rivalryMomentum =
      record.wins >= record.losses
        ? 'Rivalitas sengit—kau berhasil membalas kekalahanmu.'
        : 'Rival masih unggul; asah latihan mandiri untuk membalikkan keadaan.';
  } else if (record.losses > 0) {
    rivalryMomentum =
      'Kekalahan pahit yang membakar tekad untuk tanding ulang.';
  } else if (record.encountered) {
    rivalryMomentum = 'Lawan sedang dihadapi dalam perjalanan menuju juara.';
  }

  return (
    <aside
      aria-label="Rivalry Journal"
      className="w-full bg-[#111622] border border-slate-800 rounded-xl p-4 flex flex-col gap-3.5"
    >
      {/* Sidebar Header */}
      <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-800/80">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
            <h2 className="font-display text-base font-bold tracking-wide text-slate-100 truncate">
              Rivalry Journal
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-0.5 font-mono-tabular">
            Rekor Karier: {totalWins}M - {totalLosses}K · Laga {currentLevel}
          </p>
        </div>

        {totalBouts > 0 && (
          <button
            type="button"
            onClick={() => {
              if (!confirmReset) {
                setConfirmReset(true);
                return;
              }
              onResetJournal();
              setConfirmReset(false);
            }}
            onMouseLeave={() => setConfirmReset(false)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors shrink-0 cursor-pointer ${
              confirmReset
                ? 'bg-rose-500/20 border-rose-500/60 text-rose-300'
                : 'bg-[#0D1119] border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
            }`}
          >
            <RotateCcw className="w-3 h-3" />
            <span>{confirmReset ? 'Yakin Reset?' : 'Reset'}</span>
          </button>
        )}
      </div>

      {/* Opponent Selector List */}
      <div className="grid grid-cols-1 gap-1.5" role="tablist" aria-label="Daftar Rival">
        {ROSTER.map((rival, idx) => {
          const rRec = journal[rival.name];
          const wins = rRec?.wins ?? 0;
          const losses = rRec?.losses ?? 0;
          const isSelected = selectedRivalKey === rival.name;
          const isCurrentOpponent = activeRivalKey === rival.name;

          return (
            <button
              key={rival.name}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => {
                setConfirmReset(false);
                onSelectRival(rival.name);
              }}
              className={`w-full px-3 py-2 rounded-lg border text-left transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                isSelected
                  ? 'bg-slate-800/90 border-amber-400/70 text-white'
                  : 'bg-[#0D1119] border-slate-800/90 text-slate-300 hover:border-slate-700 hover:text-white'
              }`}
            >
              <div className="min-w-0 flex items-center gap-2">
                <span className="font-mono-tabular text-[11px] text-slate-500 shrink-0">
                  0{idx + 1}
                </span>
                <span className="font-medium text-xs truncate">
                  {rival.name}
                </span>
                {isCurrentOpponent && (
                  <span className="text-[11px] text-amber-400 shrink-0">
                    · Aktif
                  </span>
                )}
              </div>
              <span className="font-mono-tabular text-xs shrink-0 text-slate-300">
                {wins + losses > 0 ? (
                  <>
                    <span className="text-emerald-400">{wins}M</span>
                    {' - '}
                    <span className={losses > 0 ? 'text-rose-400' : 'text-slate-400'}>
                      {losses}K
                    </span>
                  </>
                ) : rRec?.encountered ? (
                  <span className="text-amber-300/90">Duel</span>
                ) : (
                  <span className="text-slate-500">—</span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Rival Dossier */}
      <div className="pt-3 border-t border-slate-800/80 space-y-3">
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-display text-base font-bold text-white truncate">
              {activeRoster.name}
            </h3>
            <span className="text-[11px] font-medium text-rose-400 shrink-0">
              {activeRoster.abilityName}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            {narrative.subtitle} · {activeRoster.hp} HP · Jangkauan{' '}
            {activeRoster.reach.toFixed(2)}m
          </p>
        </div>

        {/* Clean Tabular W/L Stats */}
        <div className="grid grid-cols-4 gap-2 py-2.5 border-y border-slate-800/80 text-center font-mono-tabular">
          <div>
            <div className="text-sm font-bold text-emerald-400">
              {record.wins}
            </div>
            <div className="text-[11px] text-slate-400">Menang</div>
          </div>
          <div>
            <div className="text-sm font-bold text-rose-400">
              {record.losses}
            </div>
            <div className="text-[11px] text-slate-400">Kalah</div>
          </div>
          <div>
            <div className="text-sm font-bold text-amber-400">
              {record.koWins}
            </div>
            <div className="text-[11px] text-slate-400">KO</div>
          </div>
          <div>
            <div className="text-sm font-bold text-slate-200">
              {record.bestFinishRound !== null ? `R${record.bestFinishRound}` : '—'}
            </div>
            <div className="text-[11px] text-slate-400">Tercepat</div>
          </div>
        </div>

        {/* Story Backstory & Father's Note */}
        <div className="space-y-2 text-xs leading-relaxed">
          <p className="text-slate-300">{narrative.backstory}</p>
          <p className="text-amber-300/90">
            <strong className="text-amber-300 font-semibold">
              Catatan Ayah:
            </strong>{' '}
            {narrative.fatherNote}
          </p>
          <p className="text-[11px] text-slate-400">{rivalryMomentum}</p>
        </div>
      </div>

      {/* Bout-by-Bout History Log */}
      <div className="pt-3 border-t border-slate-800/80 space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-semibold text-slate-200">
            Riwayat Pertemuan
          </h4>
          <span className="font-mono-tabular text-[11px] text-slate-400">
            {record.logs.length} Catatan
          </span>
        </div>

        {record.logs.length === 0 ? (
          <p className="text-xs text-slate-400 leading-relaxed">
            Belum ada catatan duel melawan {activeRoster.name}. Naik ke ring
            untuk menorehkan sejarah pertarungan pertamamu.
          </p>
        ) : (
          <div className="max-h-52 overflow-y-auto divide-y divide-slate-800/80 pr-1">
            {record.logs.map((entry) => (
              <div key={entry.id} className="py-2 first:pt-0 last:pb-0 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular">
                  <span
                    className={
                      entry.result === 'WIN'
                        ? 'font-semibold text-emerald-400'
                        : 'font-semibold text-rose-400'
                    }
                  >
                    {entry.result === 'WIN' ? 'MENANG' : 'KALAH'} {entry.method}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    Laga {entry.level} · Ronde {entry.finishRound}/3 ·{' '}
                    {entry.playerScore}-{entry.enemyScore}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 leading-snug">
                  {entry.note}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
