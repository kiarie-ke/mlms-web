import { useState } from 'react';
import { Badge, Loading, PageHeader, Stat, Table, useFetch } from '../components/ui.jsx';

const percent = (value) => `${value}%`;

export default function LearningProgress() {
  const [cohortId, setCohortId] = useState('');
  const { data, error } = useFetch(
    `/reports/learning-progress${cohortId ? `?cohortId=${encodeURIComponent(cohortId)}` : ''}`,
  );

  if (!data) return <Loading error={error} />;
  const students = data.students ?? [];
  const avgLessons = students.length
    ? Math.round(students.reduce((sum, student) => sum + student.lessonPercent, 0) / students.length)
    : 0;
  const attemptedQuizzes = students.flatMap((student) =>
    student.quizResults.filter((quiz) => quiz.percent !== null),
  );
  const avgQuiz = attemptedQuizzes.length
    ? Math.round(attemptedQuizzes.reduce((sum, quiz) => sum + quiz.percent, 0) / attemptedQuizzes.length)
    : null;

  return (
    <>
      <PageHeader title="Student progress" />
      <section className="card mb-6 max-w-xl">
        <label className="label" htmlFor="progress-cohort">Choose a cohort</label>
        <select id="progress-cohort" className="input" value={cohortId}
          onChange={(event) => setCohortId(event.target.value)}>
          <option value="">Select a cohort…</option>
          {data.cohortOptions.map((cohort) => (
            <option key={cohort.id} value={cohort.id}>{cohort.name}</option>
          ))}
        </select>
      </section>

      {!cohortId ? (
        <p className="text-sm text-ink-soft">Select a cohort to see lesson completion, quiz results, and topics needing attention.</p>
      ) : data.cohort?.id !== cohortId ? (
        <Loading error={error} />
      ) : (
        <>
          <p className="mb-4 text-sm text-ink-soft">
            {data.cohort.name} · {data.cohort.course}. Lesson progress is based on lessons students marked complete. Quiz results use each student’s best attempt.
          </p>
          <div className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Students" value={students.length} />
            <Stat label="Course modules" value={data.modules.length} />
            <Stat label="Average lesson completion" value={percent(avgLessons)} />
            <Stat label="Average best quiz score" value={avgQuiz === null ? '—' : percent(avgQuiz)} />
          </div>

          <section className="mb-8">
            <h2 className="mb-3 text-lg font-semibold">Lesson completion by student</h2>
            <Table
              rows={students}
              columns={[
                { header: 'Student', cell: (student) => (
                  <><span className="font-medium">{student.name}</span><br />
                    <span className="text-xs text-ink-soft">{student.admissionNo}</span></>
                ) },
                { header: 'Overall', cell: (student) => (
                  <>{student.completedLessons}/{student.totalLessons} lessons<br />
                    <Badge>{percent(student.lessonPercent)}</Badge></>
                ) },
                ...data.modules.map((module) => ({
                  header: module.title,
                  cell: (student) => {
                    const progress = student.modules.find((item) => item.id === module.id);
                    return progress
                      ? <>{progress.completedLessons}/{progress.totalLessons} lessons<br /><Badge>{percent(progress.percent)}</Badge></>
                      : '—';
                  },
                })),
              ]}
              empty="No students are enrolled in this cohort."
            />
          </section>

          <section>
            <h2 className="mb-3 text-lg font-semibold">Quiz results and topics to revisit</h2>
            <Table
              rows={students}
              columns={[
                { header: 'Student', cell: (student) => student.name },
                { header: 'Quiz results', cell: (student) => {
                  const results = student.quizResults.filter((quiz) => quiz.percent !== null);
                  return results.length
                    ? <ul className="space-y-1">{results.map((quiz) => (
                        <li key={quiz.id}>{quiz.title}: {quiz.score}/{quiz.total} ({quiz.percent}%)</li>
                      ))}</ul>
                    : 'No quiz attempts yet';
                } },
                { header: 'Topics needing attention', cell: (student) => student.weakTopics.length
                  ? <ul className="space-y-1">{student.weakTopics.map((topic) => (
                      <li key={topic.topic}>{topic.topic} <Badge>{percent(topic.percent)}</Badge></li>
                    ))}</ul>
                  : 'No low-scoring topics identified' },
              ]}
              empty="No students are enrolled in this cohort."
            />
          </section>
        </>
      )}
    </>
  );
}
