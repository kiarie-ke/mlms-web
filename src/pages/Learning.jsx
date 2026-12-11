import { Link } from 'react-router-dom';
import { Bar, Loading, PageHeader, useFetch } from '../components/ui.jsx';
import SharedLearningNotes from '../components/SharedLearningNotes.jsx';

export default function Learning() {
  const { data, error } = useFetch('/learning');
  if (!data) return <Loading error={error} />;
  return (
    <>
      <PageHeader title="Learning Notes" />
      <SharedLearningNotes />
      {!data.course ? (
        <p className="text-ink-soft">You have not been placed in a cohort yet.</p>
      ) : (
        <>
          <div className="card mb-6">
            <div className="mb-2 flex justify-between"><p className="font-semibold">{data.course.title}</p><p className="font-display font-bold text-brand">{data.percent}%</p></div>
            <Bar percent={data.percent} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {data.modules.map((m) => (
              <div key={m.id} className="card">
                <div className="mb-2 flex justify-between"><h3 className="font-semibold">{m.title}</h3><span className="text-sm text-ink-soft">{m.percent}%</span></div>
                <Bar percent={m.percent} />
                <ul className="mt-3 space-y-1.5">
                  {m.lessons.map((l) => (
                    <li key={l.id} className="flex items-center gap-2 text-sm">
                      <span className={l.completed ? 'text-emerald' : 'text-line'}>●</span>
                      <Link className="hover:underline" to={`/lessons/${l.id}`}>{l.title}</Link>
                    </li>
                  ))}
                  {!m.lessons.length && <li className="text-sm text-ink-soft">Lessons coming soon.</li>}
                </ul>
                <div className="mt-4 border-t border-line pt-3">
                  <p className="mb-1 text-sm font-medium">Module quizzes</p>
                  {m.quizzes.length ? (
                    <ul className="space-y-1">
                      {m.quizzes.map((quiz) => (
                        <li key={quiz.id}>
                          <Link className="text-sm text-brand hover:underline" to={`/quizzes?moduleId=${m.id}`}>
                            {quiz.title}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-ink-soft">No quiz published yet.</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
