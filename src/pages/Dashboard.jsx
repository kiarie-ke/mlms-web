import { useAuth } from '../lib/auth.jsx';
import { Bar, Loading, PageHeader, Stat, useFetch } from '../components/ui.jsx';
import { fmtDate, fmtDateTime } from '../lib/format.js';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Award, CalendarDays, ClipboardList, Flame, LockKeyhole, Megaphone, Trophy } from 'lucide-react';

export default function Dashboard() {
  const { user } = useAuth();
  const { data, error } = useFetch('/dashboard');
  const grades = useFetch(user.role === 'STUDENT' ? '/grades' : null);
  const news = useFetch('/announcements');
  const firstName = user.name.split(' ')[0];
  const today = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date());
  return (
    <>
      <PageHeader title="Dashboard" />
      <section className="relative mb-7 overflow-hidden rounded-3xl bg-gradient-to-br from-navy via-[#0C2038] to-[#173D6B] px-6 py-7 text-white shadow-lg sm:px-8 sm:py-9">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full border-[38px] border-white/[0.045]" />
        <div className="pointer-events-none absolute -bottom-24 right-1/4 h-52 w-52 rounded-full bg-cyan/10 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-cyan">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan" /> Learning workspace
            </p>
            <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Welcome back, {firstName}</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300 sm:text-base">Here’s your latest activity and what’s coming up next.</p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.07] px-4 py-3 backdrop-blur">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-cyan/15 text-cyan"><CalendarDays size={20} /></span>
            <div><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Today</p><p className="mt-0.5 text-sm font-semibold">{today}</p></div>
          </div>
        </div>
      </section>
      {!data ? <Loading error={error} /> : (
        <>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-ink">At a glance</h2>
            <span className="text-xs font-medium text-ink-soft">Your current overview</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {data.cards.map((c) => <Stat key={c.label} {...c} />)}
          </div>
          {user.role === 'STUDENT' && data.engagement && (
            <section className="mt-8" aria-labelledby="engagement-heading">
              <div className="mb-4">
                <h2 id="engagement-heading" className="font-display text-lg font-bold text-ink">Your learning streak & badges</h2>
                <p className="mt-1 text-xs text-ink-soft">
                  Keep learning through lessons, assignments, quizzes, class attendance, and discussions to earn badges.
                </p>
              </div>
              <div className="grid gap-4 lg:grid-cols-[minmax(13rem,0.7fr)_2fr]">
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-amber/20 via-orange-100 to-white p-5 shadow-sm dark:from-amber/15 dark:via-slate-800 dark:to-slate-900">
                  <div className="flex items-center gap-3">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-amber/20 text-amber">
                      <Flame size={25} />
                    </span>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">Current streak</p>
                      <p className="font-display text-3xl font-bold text-ink">
                        {data.engagement.currentStreak} <span className="text-base font-semibold">days</span>
                      </p>
                    </div>
                  </div>
                  <p className="mt-4 text-xs leading-5 text-ink-soft">
                    Complete a lesson, submit work, take a quiz, attend class, or contribute to a discussion to keep your streak going.
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {data.engagement.badges.map((badge) => (
                    <article
                      key={badge.id}
                      className={`rounded-2xl border p-4 ${
                        badge.earned
                          ? 'border-amber/30 bg-amber/10'
                          : 'border-line bg-white'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
                          badge.earned ? 'bg-amber/20 text-[#9a5a00]' : 'bg-slate-100 text-ink-soft'
                        }`}>
                          {badge.earned ? <Award size={18} /> : <LockKeyhole size={16} />}
                        </span>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-ink">{badge.title}</h3>
                          <p className="mt-1 text-xs leading-4 text-ink-soft">{badge.description}</p>
                        </div>
                      </div>
                      {!badge.earned && (
                        <div className="mt-3">
                          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-brand transition-all"
                              style={{ width: `${Math.round((badge.progress / badge.target) * 100)}%` }}
                            />
                          </div>
                          <p className="mt-1 text-right text-[10px] font-semibold text-ink-soft">
                            {badge.progress}/{badge.target}
                          </p>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </div>
            </section>
          )}
          {data.leaderboard?.length > 0 && (
            <section className="mt-8 card" aria-labelledby="leaderboard-heading">
              <div className="mb-5 flex items-center justify-between gap-4">
                <div>
                  <h2 id="leaderboard-heading" className="flex items-center gap-2 font-display text-lg font-bold text-ink">
                    <Trophy size={19} className="text-amber" /> Learner leaderboard
                  </h2>
                  <p className="mt-1 text-xs text-ink-soft">
                    Top engagement based on completed lessons, submissions, quizzes, attendance, and discussions.
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand">
                  {data.leaderboardPeriod ?? 'Last 30 days'}
                </span>
              </div>
              <div className="divide-y divide-line">
                {data.leaderboard.map((entry) => (
                  <div key={entry.studentId} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-bold ${
                      entry.rank === 1 ? 'bg-amber/20 text-[#9a5a00]' : 'bg-slate-100 text-ink-soft'
                    }`}>
                      {entry.rank}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{entry.name}</p>
                      <p className="mt-0.5 text-xs text-ink-soft">
                        {entry.lessons} lessons · {entry.submissions} submissions · {entry.quizAttempts} quizzes
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-cyan/10 px-3 py-1.5 text-sm font-bold text-cyan">
                      {entry.points} pts
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
          {user.role === 'STUDENT' && (
            <section className="mt-8 grid gap-6 xl:grid-cols-2" aria-label="Learning progress">
              <div className="card">
                <div className="mb-5">
                  <h2 className="font-display text-lg font-bold text-ink">Learning progress</h2>
                  <p className="mt-1 text-xs text-ink-soft">Your course, assignment, and attendance progress.</p>
                </div>
                <div className="space-y-5">
                  {[
                    {
                      label: 'Course lessons',
                      progress: data.learningProgress?.course,
                      value: data.learningProgress?.course
                        ? `${data.learningProgress.course.done}/${data.learningProgress.course.total} lessons`
                        : 'No course assigned',
                    },
                    {
                      label: 'Assignments submitted',
                      progress: data.learningProgress?.assignments,
                      value: data.learningProgress?.assignments.total
                        ? `${data.learningProgress.assignments.completed}/${data.learningProgress.assignments.total} assignments`
                        : 'No assignments yet',
                    },
                    {
                      label: 'Attendance',
                      progress: data.learningProgress?.attendance,
                      value: data.learningProgress?.attendance.total
                        ? `${data.learningProgress.attendance.attended}/${data.learningProgress.attendance.total} classes attended`
                        : 'No attendance recorded',
                    },
                  ].map(({ label, progress, value }) => (
                    <div key={label}>
                      <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                        <span className="font-semibold text-ink">{label}</span>
                        <span className="text-ink-soft">{progress?.percent == null ? '—' : `${progress.percent}%`}</span>
                      </div>
                      {progress?.percent == null ? (
                        <p className="text-xs text-ink-soft">{value}</p>
                      ) : (
                        <>
                          <Bar percent={progress.percent} />
                          <p className="mt-1.5 text-xs text-ink-soft">{value}</p>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <div className="card">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-ink">Recent grades</h2>
                    <p className="mt-1 text-xs text-ink-soft">Your latest graded assignments and quizzes.</p>
                  </div>
                  <Link to="/grades" className="text-sm font-semibold text-brand">All grades</Link>
                </div>
                {!grades.data ? (
                  <Loading error={grades.error} />
                ) : grades.data.rows.length ? (
                  <div className="divide-y divide-line">
                    {grades.data.rows.slice(0, 5).map((grade) => (
                      <div key={grade.id} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-ink">{grade.title}</p>
                          <p className="mt-1 text-xs text-ink-soft">{grade.kind} · {fmtDate(grade.date)}</p>
                        </div>
                        <span className="shrink-0 rounded-full bg-brand/10 px-3 py-1 text-sm font-bold text-brand">
                          {grade.score}/{grade.max}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl bg-slate-50 p-4 text-sm text-ink-soft">Grades will appear here after work is marked.</p>
                )}
              </div>
            </section>
          )}
          <section className="mt-8" aria-labelledby="next-actions-heading">
            <div className="mb-4 flex items-end justify-between gap-4">
              <div>
                <h2 id="next-actions-heading" className="font-display text-lg font-bold text-ink">{user.role === 'STUDENT' ? 'Your next steps' : 'Needs your attention'}</h2>
                <p className="mt-1 text-xs text-ink-soft">{user.role === 'STUDENT' ? 'A quick look at what you can do next.' : 'Priority items across your workspace.'}</p>
              </div>
            </div>
            {data.nextActions?.length ? (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {data.nextActions.map((action) => (
                  <Link key={action.id} to={action.href} className="group rounded-2xl border border-line bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-md">
                    <div className="flex items-start justify-between gap-4">
                      <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand/10 text-brand"><ClipboardList size={19} /></span>
                      <span className="rounded-full bg-amber/15 px-2.5 py-1 text-xs font-bold text-[#9a5a00]">{action.value}</span>
                    </div>
                    <h3 className="mt-4 font-semibold text-ink">{action.title}</h3>
                    <p className="mt-1 min-h-10 text-sm leading-5 text-ink-soft">{action.description}</p>
                    <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand">View details <ArrowRight size={15} className="transition group-hover:translate-x-0.5" /></span>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-3 rounded-2xl border border-emerald/20 bg-emerald/5 p-5 text-sm text-emerald">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-emerald/10"><ClipboardList size={18} /></span>
                <span><strong className="block">You’re all caught up.</strong><span className="text-emerald/80">There are no priority items right now.</span></span>
              </div>
            )}
          </section>
          {user.role === 'STUDENT' && data.openAssignments?.length > 0 && (
            <section className="mt-8" aria-labelledby="assignments-heading">
              <div className="mb-4 flex items-end justify-between gap-4">
                <div>
                  <h2 id="assignments-heading" className="font-display text-lg font-bold text-ink">Assignments & deadlines</h2>
                  <p className="mt-1 text-xs text-ink-soft">Outstanding work, prioritized by deadline.</p>
                </div>
                <Link to="/assignments" className="inline-flex items-center gap-1 text-sm font-semibold text-brand">All assignments <ArrowRight size={15} /></Link>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {data.openAssignments.map((assignment) => {
                  const overdue = assignment.dueDate && new Date(assignment.dueDate) < new Date();
                  return (
                    <Link key={assignment.id} to="/assignments" className="rounded-2xl border border-line bg-white p-4 shadow-sm transition hover:border-brand/30 hover:shadow-md">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-semibold text-ink">{assignment.title}</h3>
                        {overdue && <span className="shrink-0 rounded-full bg-red-100 px-2 py-1 text-[10px] font-bold text-red-700">Overdue</span>}
                      </div>
                      <p className="mt-2 text-xs text-ink-soft">{assignment.dueDate ? `Due ${fmtDate(assignment.dueDate)}` : 'No due date'}</p>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
          <div className="mt-8 grid gap-6 xl:grid-cols-2">
            <section>
              <div className="mb-4 flex items-center justify-between gap-3">
                <div><h2 className="font-display text-lg font-bold text-ink">Upcoming classes</h2><p className="mt-1 text-xs text-ink-soft">Your next scheduled sessions</p></div>
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand/10 text-brand"><CalendarDays size={19} /></span>
              </div>
              <div className="space-y-3">
                {data.upcoming.map((c) => (
                  <div key={c.id} className="card flex items-center justify-between gap-4 transition hover:border-brand/25 hover:shadow-md">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-cyan/10 text-cyan"><CalendarDays size={19} /></span>
                      <div className="min-w-0"><p className="truncate font-semibold text-ink">{c.title}</p><p className="mt-1 text-xs text-ink-soft">{fmtDateTime(c.date)}</p></div>
                    </div>
                    {c.meetingUrl && <a className="btn-primary shrink-0" href={c.meetingUrl} target="_blank" rel="noreferrer noopener">Join <ArrowUpRight size={15} /></a>}
                  </div>
                ))}
                {!data.upcoming.length && <div className="card flex items-center gap-3 text-sm text-ink-soft"><CalendarDays size={18} className="text-slate-400" />No upcoming classes.</div>}
              </div>
            </section>
            <section>
              <div className="mb-4 flex items-center justify-between gap-3">
                <div><h2 className="font-display text-lg font-bold text-ink">Latest announcements</h2><p className="mt-1 text-xs text-ink-soft">Updates from your school</p></div>
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber/15 text-[#b45309]"><Megaphone size={19} /></span>
              </div>
              <div className="space-y-3">
                {news.data?.slice(0, 3).map((a) => (
                  <article key={a.id} className="card transition hover:border-brand/25 hover:shadow-md">
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand"><Megaphone size={17} /></span>
                      <div><p className="font-semibold text-ink">{a.title}</p><p className="mt-1.5 line-clamp-3 text-sm leading-6 text-ink-soft">{a.body}</p></div>
                    </div>
                  </article>
                ))}
                {news.data && !news.data.length && <div className="card flex items-center gap-3 text-sm text-ink-soft"><Megaphone size={18} className="text-slate-400" />Nothing new.</div>}
                {!news.data && news.error && <Loading error={news.error} />}
              </div>
            </section>
          </div>
        </>
      )}
    </>
  );
}
