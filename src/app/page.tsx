'use client';

import React, { useEffect, useState, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { OmniStore } from '@/lib/store';
import {
  Profile,
  NutritionLog,
  WorkoutSession,
  BodyMetric,
  WaterLog,
  SecondBrainNote,
  Contest,
  ContestSubject,
  FinancialTransaction,
  FinancialGoal,
} from '@/lib/types';
import { calculateMacroPercentages, calculateWeeklyStreak } from '@/lib/consistency';
import { formatBRL } from '@/lib/finance';
import {
  Flame,
  Droplets,
  Dumbbell,
  Plus,
  Minus,
  Brain,
  Scale,
  TrendingDown,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Apple,
  Zap,
  GraduationCap,
  Wallet,
  PiggyBank,
} from 'lucide-react';

export default function DashboardPage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [nutritionLogs, setNutritionLogs] = useState<NutritionLog[]>([]);
  const [workoutSessions, setWorkoutSessions] = useState<WorkoutSession[]>([]);
  const [waterLogs, setWaterLogs] = useState<WaterLog[]>([]);
  const [bodyMetrics, setBodyMetrics] = useState<BodyMetric[]>([]);
  const [notes, setNotes] = useState<SecondBrainNote[]>([]);
  const [contests, setContests] = useState<Contest[]>([]);
  const [contestSubjects, setContestSubjects] = useState<ContestSubject[]>([]);
  const [financialTransactions, setFinancialTransactions] = useState<FinancialTransaction[]>([]);
  const [financialGoals, setFinancialGoals] = useState<FinancialGoal[]>([]);
  const [waterAdding, setWaterAdding] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [p, n, w, wt, b, nt, cList, csList, fTx, fGoals] = await Promise.all([
        OmniStore.getProfile(),
        OmniStore.getNutritionLogs(),
        OmniStore.getWorkoutSessions(),
        OmniStore.getWaterLogs(),
        OmniStore.getBodyMetrics(),
        OmniStore.getNotes(),
        OmniStore.getContests(),
        OmniStore.getContestSubjects(),
        OmniStore.getFinancialTransactions(),
        OmniStore.getFinancialGoals(),
      ]);
      setProfile(p);
      setNutritionLogs(n);
      setWorkoutSessions(w);
      setWaterLogs(wt);
      setBodyMetrics(b);
      setNotes(nt);
      setContests(cList);
      setContestSubjects(csList);
      setFinancialTransactions(fTx);
      setFinancialGoals(fGoals);
    } catch (err) {
      console.error('Erro ao carregar dados do Dashboard:', err);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddWater = useCallback(
    async (amount: number) => {
      setWaterAdding(true);
      setErrorMessage(null);
      try {
        await OmniStore.addWaterLog(amount);
        await loadData();
      } catch (err: any) {
        console.error(err);
        setErrorMessage(err?.message || 'Erro ao registrar água no banco de dados.');
      } finally {
        setWaterAdding(false);
      }
    },
    [loadData]
  );

  const handleSubtractWater = useCallback(
    async (amount: number) => {
      setWaterAdding(true);
      setErrorMessage(null);
      try {
        await OmniStore.subtractWaterLog(amount);
        await loadData();
      } catch (err: any) {
        console.error(err);
        setErrorMessage(err?.message || 'Erro ao atualizar água no banco de dados.');
      } finally {
        setWaterAdding(false);
      }
    },
    [loadData]
  );

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const currentMonthPrefix = useMemo(() => todayStr.slice(0, 7), [todayStr]);

  const {
    totalCalories,
    totalProtein,
    totalCarbs,
    totalFats,
    targetCal,
    targetProt,
    targetCarbs,
    targetFats,
    targetWater,
    calPercentage,
    protPercentage,
    carbsPercentage,
    fatsPercentage,
    todayWater,
    waterPercentage,
    workoutToday,
    latestNote,
    latestWeight,
    prevWeight,
    todayMacros,
    weeklyStreakData,
    activeContest,
    activeContestPct,
    activeContestCompletedTopics,
    activeContestTotalTopics,
    monthIncome,
    monthExpense,
    monthBalance,
    totalCofrinhos,
  } = useMemo(() => {
    const todayNutrition = nutritionLogs.filter(
      (l) => (l.log_date || l.logged_at.split('T')[0]) === todayStr
    );
    const totCal = todayNutrition.reduce((acc, curr) => acc + Number(curr.calories || 0), 0);
    const totProt = todayNutrition.reduce((acc, curr) => acc + Number(curr.protein_g || 0), 0);
    const totCarbs = todayNutrition.reduce((acc, curr) => acc + Number(curr.carbs_g || 0), 0);
    const totFats = todayNutrition.reduce((acc, curr) => acc + Number(curr.fats_g || 0), 0);

    const tCal = profile?.daily_calorie_target || 2500;
    const tProt = profile?.daily_protein_target || 160;
    const tCarbs = profile?.daily_carbs_target || 280;
    const tFats = profile?.daily_fats_target || 70;
    const tWater = profile?.daily_water_target || 3000;

    const calPct = Math.min(100, Math.round((totCal / tCal) * 100));
    const protPct = Math.min(100, Math.round((totProt / tProt) * 100));
    const carbsPct = Math.min(100, Math.round((totCarbs / tCarbs) * 100));
    const fatsPct = Math.min(100, Math.round((totFats / tFats) * 100));

    const waterSum = waterLogs
      .filter((w) => w.logged_at.split('T')[0] === todayStr)
      .reduce((acc, curr) => acc + Number(curr.amount_ml || 0), 0);
    const waterPct = Math.min(100, Math.round((waterSum / tWater) * 100));

    const wToday = workoutSessions.some(
      (s) => s.session_date === todayStr || s.created_at.split('T')[0] === todayStr
    );

    const lNote = notes[0];
    const lWeight = bodyMetrics[bodyMetrics.length - 1];
    const pWeight = bodyMetrics.length > 1 ? bodyMetrics[bodyMetrics.length - 2] : null;

    const tMacros = calculateMacroPercentages(totProt, totCarbs, totFats);
    const wStreak = calculateWeeklyStreak(
      workoutSessions,
      profile?.weekly_workout_target || 4
    );

    // Active Contest Stats
    const actContest = contests.find((c) => c.is_active) || contests[0] || null;
    const actSubjects = actContest
      ? contestSubjects.filter((s) => s.contest_id === actContest.id)
      : [];
    const compTopics = actSubjects.filter((s) => s.is_completed).length;
    const totTopics = actSubjects.length;
    const actPct = totTopics > 0 ? Math.round((compTopics / totTopics) * 100) : 0;

    // Current Month Finance Stats
    const monthTxs = financialTransactions.filter((t) =>
      t.transaction_date.startsWith(currentMonthPrefix)
    );
    const mInc = monthTxs
      .filter((t) => t.type === 'income')
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);
    const mExp = monthTxs
      .filter((t) => t.type === 'expense')
      .reduce((acc, t) => acc + Number(t.amount || 0), 0);
    const mBal = mInc - mExp;
    const totCof = financialGoals.reduce(
      (acc, g) => acc + Number(g.current_amount || 0),
      0
    );

    return {
      totalCalories: totCal,
      totalProtein: totProt,
      totalCarbs: totCarbs,
      totalFats: totFats,
      targetCal: tCal,
      targetProt: tProt,
      targetCarbs: tCarbs,
      targetFats: tFats,
      targetWater: tWater,
      calPercentage: calPct,
      protPercentage: protPct,
      carbsPercentage: carbsPct,
      fatsPercentage: fatsPct,
      todayWater: waterSum,
      waterPercentage: waterPct,
      workoutToday: wToday,
      latestNote: lNote,
      latestWeight: lWeight,
      prevWeight: pWeight,
      todayMacros: tMacros,
      weeklyStreakData: wStreak,
      activeContest: actContest,
      activeContestPct: actPct,
      activeContestCompletedTopics: compTopics,
      activeContestTotalTopics: totTopics,
      monthIncome: mInc,
      monthExpense: mExp,
      monthBalance: mBal,
      totalCofrinhos: totCof,
    };
  }, [
    nutritionLogs,
    waterLogs,
    workoutSessions,
    bodyMetrics,
    notes,
    contests,
    contestSubjects,
    financialTransactions,
    financialGoals,
    profile,
    todayStr,
    currentMonthPrefix,
  ]);

  return (
    <div className="space-y-8 animate-fadeIn">
      {/* Header Banner */}
      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-rose-950/80 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-center justify-between gap-2">
          <span>⚠️ {errorMessage}</span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-400 hover:text-white shrink-0 px-2 font-bold"
          >
            ✕
          </button>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 glass-panel p-6 border-slate-800 bg-gradient-to-r from-slate-900/90 via-slate-900/60 to-slate-900/90">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
            <span className="text-xs uppercase tracking-wider text-emerald-400 font-semibold">
              Painel de Alta Performance
            </span>
          </div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
            Resumo do Seu Dia
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Visão consolidada de nutrição, hidratação, treino, concursos, finanças e notas ativas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Weekly Streak Badge */}
          <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-slate-950/90 border border-amber-500/40 shadow-lg shadow-amber-500/10">
            <div className="p-1.5 rounded-xl bg-amber-500/20 text-amber-400">
              <Zap className="h-4 w-4 fill-amber-400 animate-pulse" />
            </div>
            <div className="text-left">
              <span className="text-xs font-black text-white block tracking-tight">
                ⚡ {weeklyStreakData.currentStreak} Semanas Seguidas
              </span>
              <span className="text-[10px] text-amber-400 font-bold block">
                {weeklyStreakData.currentWeekWorkouts}/{weeklyStreakData.targetWorkoutsPerWeek} treinos na semana
              </span>
            </div>
          </div>

          <Link
            href="/nutrition"
            className="px-4 py-2.5 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 text-xs font-semibold hover:bg-cyan-500/20 transition flex items-center gap-2"
          >
            <Apple className="h-4 w-4" />
            Registrar Refeição
          </Link>
          <Link
            href="/workout"
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 text-slate-950 font-bold text-xs hover:opacity-90 transition shadow-lg shadow-cyan-500/20 flex items-center gap-2"
          >
            <Dumbbell className="h-4 w-4 text-slate-950" />
            Novo Treino
          </Link>
        </div>
      </div>

      {/* Primary Grid: Calories & Macros Progress + Water */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calories Progress Card */}
        <div className="glass-card p-6 rounded-2xl relative overflow-hidden flex flex-col justify-between">
          <div className="absolute top-0 right-0 p-6 opacity-10 pointer-events-none">
            <Flame className="h-32 w-32 text-amber-500" />
          </div>

          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400">
                  <Flame className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-slate-200 text-base">Balanço Calórico</h3>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-800 text-slate-300">
                Meta: {targetCal} kcal
              </span>
            </div>

            <div className="my-4 text-center space-y-1.5">
              <div>
                <span className="text-4xl font-extrabold text-white tracking-tight">
                  {totalCalories}
                </span>
                <span className="text-slate-400 text-sm ml-1">/ {targetCal} kcal</span>
              </div>

              <div className="pt-0.5">
                {totalCalories > targetCal ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-extrabold">
                    <Flame className="h-3.5 w-3.5" />
                    +{totalCalories - targetCal} kcal (Superávit Calórico)
                  </span>
                ) : totalCalories < targetCal ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-cyan-400 text-xs font-extrabold">
                    <TrendingDown className="h-3.5 w-3.5" />
                    {totalCalories - targetCal} kcal (Défice Calórico)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-extrabold">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    0 kcal (Em Manutenção)
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2 mt-4">
            <div className="flex justify-between text-xs text-slate-400 font-medium">
              <span>Progresso</span>
              <span className="text-amber-400 font-bold">{calPercentage}%</span>
            </div>
            <div className="w-full h-3 bg-slate-800 rounded-full overflow-hidden p-0.5 border border-slate-700/50">
              <div
                className="h-full bg-gradient-to-r from-amber-500 to-orange-500 rounded-full transition-all duration-500"
                style={{ width: `${calPercentage}%` }}
              />
            </div>
          </div>
        </div>

        {/* Macronutrients Grid Card */}
        <div className="glass-card p-6 rounded-2xl flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-200 text-base flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-cyan-400" />
              Macronutrientes
            </h3>
            <span className="text-xs text-slate-400">Total Diário</span>
          </div>

          <div className="space-y-4">
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-medium">
                <span className="text-cyan-300">
                  Proteínas ({totalProtein.toFixed(0)}g / {targetProt}g)
                </span>
                <span className="text-cyan-400 font-bold">{protPercentage}%</span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-cyan-400 rounded-full transition-all duration-500"
                  style={{ width: `${protPercentage}%` }}
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs font-medium">
                <span className="text-emerald-300">
                  Carboidratos ({totalCarbs.toFixed(0)}g / {targetCarbs}g)
                </span>
                <span className="text-emerald-400 font-bold">{carbsPercentage}%</span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-400 rounded-full transition-all duration-500"
                  style={{ width: `${carbsPercentage}%` }}
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs font-medium">
                <span className="text-indigo-300">
                  Gorduras ({totalFats.toFixed(0)}g / {targetFats}g)
                </span>
                <span className="text-indigo-400 font-bold">{fatsPercentage}%</span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-indigo-400 rounded-full transition-all duration-500"
                  style={{ width: `${fatsPercentage}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="text-slate-400">Distribuição % de Kcal:</span>
              <span className="text-purple-300">
                P:{todayMacros.pPct}% | C:{todayMacros.cPct}% | G:{todayMacros.fPct}%
              </span>
            </div>
            <div className="w-full h-2.5 bg-slate-950 rounded-full overflow-hidden flex border border-slate-800">
              <div
                style={{ width: `${todayMacros.cPct}%` }}
                className="h-full bg-cyan-400 transition-all"
                title={`Carboidratos: ${todayMacros.cPct}%`}
              />
              <div
                style={{ width: `${todayMacros.pPct}%` }}
                className="h-full bg-purple-500 transition-all"
                title={`Proteínas: ${todayMacros.pPct}%`}
              />
              <div
                style={{ width: `${todayMacros.fPct}%` }}
                className="h-full bg-amber-400 transition-all"
                title={`Gorduras: ${todayMacros.fPct}%`}
              />
            </div>
          </div>
        </div>

        {/* Water Intake Quick Card */}
        <div className="glass-card p-6 rounded-2xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
                  <Droplets className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-slate-200 text-base">Consumo de Água</h3>
              </div>
              <span className="text-xs font-bold text-cyan-400">{waterPercentage}%</span>
            </div>

            <div className="my-3 text-center">
              <span className="text-3xl font-extrabold text-cyan-300 tracking-tight">
                {todayWater} <span className="text-sm font-normal text-slate-400">ml</span>
              </span>
              <p className="text-xs text-slate-400">Meta: {targetWater} ml</p>
            </div>

            <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden mb-4">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-blue-500 rounded-full transition-all duration-500"
                style={{ width: `${waterPercentage}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            <button
              onClick={() => handleSubtractWater(250)}
              disabled={waterAdding || todayWater <= 0}
              className="py-2 px-1.5 rounded-xl bg-slate-900 hover:bg-rose-950/40 border border-slate-800 hover:border-rose-500/30 text-rose-400 text-[11px] font-bold flex items-center justify-center gap-0.5 transition active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed"
              title="Subtrair 250ml"
            >
              <Minus className="h-3 w-3" />
              250
            </button>
            <button
              onClick={() => handleSubtractWater(100)}
              disabled={waterAdding || todayWater <= 0}
              className="py-2 px-1.5 rounded-xl bg-slate-900 hover:bg-rose-950/30 border border-slate-800 hover:border-rose-500/20 text-slate-300 hover:text-rose-300 text-[11px] font-bold flex items-center justify-center gap-0.5 transition active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed"
              title="Subtrair 100ml"
            >
              <Minus className="h-3 w-3" />
              100
            </button>
            <button
              onClick={() => handleAddWater(250)}
              disabled={waterAdding}
              className="py-2 px-1.5 rounded-xl bg-cyan-950/50 hover:bg-cyan-900/60 border border-cyan-500/30 text-cyan-300 text-[11px] font-bold flex items-center justify-center gap-0.5 transition active:scale-95"
              title="Adicionar 250ml"
            >
              <Plus className="h-3 w-3" />
              250
            </button>
            <button
              onClick={() => handleAddWater(500)}
              disabled={waterAdding}
              className="py-2 px-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 text-[11px] font-extrabold flex items-center justify-center gap-0.5 hover:opacity-90 transition active:scale-95 shadow-md shadow-cyan-500/20"
              title="Adicionar 500ml"
            >
              <Plus className="h-3 w-3 stroke-[3]" />
              500
            </button>
          </div>
        </div>
      </div>

      {/* Secondary Row: Financeiro + Concursos & TAF + Workout Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Financeiro Quick Summary Card */}
        <div className="glass-card p-6 rounded-2xl flex flex-col justify-between border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400">
                <Wallet className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-slate-200 text-base">Balanço Financeiro (Mês)</h3>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              {currentMonthPrefix}
            </span>
          </div>

          <div className="my-2 space-y-2">
            <div>
              <span className="text-[11px] text-slate-400 block">Saldo Líquido do Mês</span>
              <span
                className={`text-2xl font-extrabold ${
                  monthBalance >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {formatBRL(monthBalance)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs pt-1">
              <div className="p-2 rounded-xl bg-slate-950/70 border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Receitas</span>
                <span className="font-bold text-emerald-400">{formatBRL(monthIncome)}</span>
              </div>
              <div className="p-2 rounded-xl bg-slate-950/70 border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Despesas</span>
                <span className="font-bold text-rose-400">{formatBRL(monthExpense)}</span>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-1 text-slate-400">
              <span className="flex items-center gap-1">
                <PiggyBank className="h-3.5 w-3.5 text-violet-400" />
                Total nos Cofrinhos:
              </span>
              <strong className="text-violet-300">{formatBRL(totalCofrinhos)}</strong>
            </div>
          </div>

          <Link
            href="/financeiro"
            className="w-full py-2.5 mt-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 transition"
          >
            <span>Abrir Central Financeira</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Concursos & Edital Summary Card */}
        <div className="glass-card p-6 rounded-2xl flex flex-col justify-between border-l-4 border-l-indigo-500">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400">
                <GraduationCap className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-slate-200 text-base">Concurso em Foco</h3>
            </div>
            {activeContest && (
              <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-[10px] font-bold">
                {activeContest.institution || 'Ativo'}
              </span>
            )}
          </div>

          {activeContest ? (
            <div className="my-3 space-y-2.5">
              <h4 className="text-sm font-extrabold text-white truncate">
                {activeContest.title}
              </h4>
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400">
                    Edital Verticalizado ({activeContestCompletedTopics}/{activeContestTotalTopics})
                  </span>
                  <span className="font-bold text-cyan-400">{activeContestPct}%</span>
                </div>
                <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-indigo-500 to-cyan-400 rounded-full transition-all duration-500"
                    style={{ width: `${activeContestPct}%` }}
                  />
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400 my-4">
              Nenhum concurso ativo cadastrado. Importe seu edital em PDF com IA ou crie manualmente.
            </p>
          )}

          <Link
            href="/contests"
            className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 transition"
          >
            <span>Ir para Concursos & TAF</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {/* Workout Status Today Card */}
        <div className="glass-card p-6 rounded-2xl flex flex-col justify-between border-l-4 border-l-cyan-500">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400">
                <Dumbbell className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-slate-200 text-base">Treino Hoje</h3>
            </div>
            {workoutToday ? (
              <span className="px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Registrado
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold flex items-center gap-1">
                <AlertCircle className="h-3.5 w-3.5" />
                Pendente
              </span>
            )}
          </div>

          <div className="my-4">
            {workoutToday ? (
              <p className="text-xs text-slate-300">
                Sessão de treino concluída com sucesso! Volume registrado e analisado pelo Treinador IA.
              </p>
            ) : (
              <p className="text-xs text-slate-400">
                Nenhuma sessão registrada para hoje. Fale por voz ou digite para computar séries e cargas.
              </p>
            )}
          </div>

          <Link
            href="/workout"
            className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 transition"
          >
            <span>Ir para Módulo de Treino</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Tertiary Row: Second Brain & Latest Body Weight */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Quick Widget: Latest Note from Second Brain */}
        <div className="glass-card p-6 rounded-2xl flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-violet-500/10 text-violet-400">
                <Brain className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-slate-200 text-base">Segundo Cérebro</h3>
            </div>
            {latestNote && (
              <span className="px-2 py-0.5 rounded bg-violet-500/20 text-violet-300 text-[10px] font-semibold uppercase">
                {latestNote.category}
              </span>
            )}
          </div>

          {latestNote ? (
            <div className="my-2">
              <h4 className="text-sm font-semibold text-white line-clamp-1">
                {latestNote.title}
              </h4>
              <p className="text-xs text-slate-400 mt-1 line-clamp-2">
                {latestNote.content}
              </p>
            </div>
          ) : (
            <p className="text-xs text-slate-500 my-4">Nenhuma nota anotada ainda.</p>
          )}

          <Link
            href="/second-brain"
            className="text-xs text-violet-400 hover:text-violet-300 font-semibold flex items-center gap-1 mt-2"
          >
            <span>Ver todas as notas ({notes.length})</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Quick Widget: Latest Body Weight */}
        <div className="glass-card p-6 rounded-2xl flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400">
                <Scale className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-slate-200 text-base">Última Pesagem</h3>
            </div>
            <span className="text-[10px] text-slate-400">
              {latestWeight
                ? new Date(latestWeight.logged_at).toLocaleDateString('pt-BR')
                : '-'}
            </span>
          </div>

          {latestWeight ? (
            <div className="my-2 flex items-baseline gap-2">
              <span className="text-3xl font-extrabold text-white">
                {latestWeight.weight_kg}{' '}
                <span className="text-sm font-normal text-slate-400">kg</span>
              </span>
              {prevWeight && (
                <span className="text-xs text-emerald-400 font-medium flex items-center">
                  <TrendingDown className="h-3.5 w-3.5 mr-0.5" />
                  {(latestWeight.weight_kg - prevWeight.weight_kg).toFixed(1)} kg
                </span>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-500 my-4">Nenhum peso registrado.</p>
          )}

          <Link
            href="/physical"
            className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold flex items-center gap-1 mt-2"
          >
            <span>Ver evolução física & IA Coach</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
