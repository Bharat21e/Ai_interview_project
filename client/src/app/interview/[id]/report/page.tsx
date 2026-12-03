'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import TopicChart from '@/components/dashboard/TopicChart';
import FeedbackCard from '@/components/interview/FeedbackCard';
import ProtectedRoute from '@/components/layout/ProtectedRoute';
import { ErrorBox, ScoreBadge, Spinner } from '@/components/ui';
import { formatDate, label } from '@/lib/format';
import { interviewApi } from '@/services/api';
import type { InterviewDetail, Report } from '@/types';

const Pills = ({ title, items, warn }: { title: string; items: string[]; warn?: boolean }) =>
  items.length ? (
    <div className="panel"><h2 className="mb-3">{title}</h2>
      <ul className="space-y-2 text-sm">{items.map((s, i) => <li key={i} className="flex gap-2"><span aria-hidden className={warn ? 'text-amber-600' : 'text-emerald-600'}>{warn ? '–' : '+'}</span>{s}</li>)}</ul></div>
  ) : null;

function Content() {
  const { id } = useParams<{ id: string }>();
  const [report, setReport] = useState<Report | null>(null);
  const [detail, setDetail] = useState<InterviewDetail | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([interviewApi.report(id), interviewApi.get(id)])
      .then(([r, d]) => { setReport(r.report); setDetail(d); })
      .catch((e) => setError(e.message));
  }, [id]);

  if (error) return <div className="page space-y-3"><ErrorBox message={error} /><Link href={`/interview/${id}`} className="btn-secondary">Back to interview</Link></div>;
  if (!report || !detail) return <Spinner text="Loading report…" />;

  return (
    <div className="page space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h1>{detail.interview.role} – report</h1>
          <p className="mt-1 text-sm text-slate-500">{label(detail.interview.interviewType)} · {label(detail.interview.difficulty)} · {formatDate(report.generatedAt)}</p></div>
        <div className="no-print flex gap-2"><button className="btn-secondary" onClick={() => window.print()}>Save as PDF</button><Link href="/interview/new" className="btn-primary">Practise again</Link></div>
      </div>

      <div className="panel flex flex-wrap items-center gap-6">
        <div><p className="text-sm text-slate-500">Overall score</p><p className="stat">{report.overallScore}<span className="text-lg text-slate-400">/100</span></p></div>
        <p className="min-w-[240px] flex-1 leading-relaxed">{report.summary}</p>
      </div>

      {report.topicScores.length > 0 && <div className="panel"><h2 className="mb-4">Score by topic</h2><TopicChart data={report.topicScores} /></div>}
      <div className="grid gap-6 md:grid-cols-2"><Pills title="Strengths" items={report.strengths} /><Pills title="Gaps to work on" items={report.weaknesses} warn /></div>
      {report.recommendedTopics.length > 0 && <div className="panel"><h2 className="mb-3">Study next</h2><div className="flex flex-wrap gap-2">{report.recommendedTopics.map((t) => <span key={t} className="chip-warn">{t}</span>)}</div></div>}

      <section className="space-y-4">
        <h2>Question by question</h2>
        {detail.questions.map((q) => {
          const a = detail.answers.find((x) => x.questionId === q._id);
          if (!a) return null;
          return (
            <div key={q._id} className="panel space-y-4">
              <div className="flex items-start justify-between gap-3">
                <p className="font-medium text-ink">{q.isFollowUp && <span className="chip-warn mr-2">Follow-up</span>}{q.questionText}</p>
                {a.evaluation && <ScoreBadge score={a.evaluation.overallScore} />}
              </div>
              <div className="rounded-lg bg-slate-50 p-3 text-sm"><p className="mb-1 font-medium">Your answer{a.answerMode === 'voice' ? ' (dictated)' : ''}</p>{a.skipped ? <em>Skipped</em> : q.questionType === 'coding' ? <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-xs">{a.answerText}</pre> : a.answerText}</div>
              {a.evaluation && <FeedbackCard ev={a.evaluation} skipped={a.skipped} />}
            </div>
          );
        })}
      </section>
    </div>
  );
}
export default function ReportPage() { return <ProtectedRoute><Content /></ProtectedRoute>; }
