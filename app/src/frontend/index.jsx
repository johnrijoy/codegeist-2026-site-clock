/**
 * Site Clock: the RFI view on a Jira work item.
 *
 * Used by two modules: the issue panel (main column) and the issue context panel (right side, shown on every work
 * item without being added by hand; its title carries a status lozenge from src/context.js).
 *
 * For an RFI (a work item with the "rfi" label), top to bottom:
 *   1. the headline: one lozenge and one sentence ("2 days overdue · holding up the Level 3 slab pour · ...")
 *   2. the chain tracker: raised -> reply due -> work needs it -> notice due
 *   3. the answer (or a box to record it)
 *   4. "answered before": earlier RFIs asking the same question, with their answers
 *   5. the work it holds up, with slack and the money at risk
 *   6. the spec sections and drawings it refers to
 * For a delay event: the notice countdown, the money at risk, what happened, and the next step.
 * For any other work item: mark it as an RFI, or add the sample project.
 *
 * UI Kit only (components from @forge/react); all data comes from the resolver in src/resolvers.
 */
import React, { useEffect, useState, useCallback } from 'react';
import ForgeReconciler, {
  Box, Button, Heading, Icon, Inline, Link, Lozenge, Modal, ModalBody, ModalFooter, ModalHeader, ModalTitle,
  ModalTransition, ProgressBar, ProgressTracker, SectionMessage, Spinner, Stack, Strong, Tag, TagGroup, Text, TextArea, Tooltip,
  xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { fmt, short, plural, money, TIPS, plain, tiny } from './format';

const card = xcss({
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  borderRadius: 'border.radius.200',
  padding: 'space.150',
});

/** A small heading with a "?" tooltip that explains the word. */
const Section = ({ title, tip, children }) => (
  <Stack space="space.075">
    <Inline space="space.050" alignBlock="center">
      <Heading size="xsmall">{title}</Heading>
      {tip && (
        <Tooltip content={tip}>
          <Icon glyph="question-circle" label={`What is "${title}"?`} size="small" color="color.icon.subtle" />
        </Tooltip>
      )}
    </Inline>
    {children}
  </Stack>
);

/** Lozenge and sentence for one piece of held-up work. */
function heldLine(h) {
  switch (h.state) {
    case 'clear': return { appearance: 'success', tag: 'clear', text: 'RFI answered' };
    case 'held': return { appearance: 'removed', tag: 'held now', text: `needed ${fmt(h.neededBy)}, still no answer` };
    case 'late': return { appearance: 'removed', tag: 'will be late', text: `needed ${fmt(h.neededBy)}: the answer is due ${plural(-h.slack, 'business day')} after that` };
    case 'risk': return { appearance: 'moved', tag: 'at risk', text: `needed ${fmt(h.neededBy)}, only ${plural(h.slack, 'business day')} of slack` };
    default: return { appearance: 'default', tag: 'on track', text: h.neededBy ? `needed ${fmt(h.neededBy)}, ${plural(h.slack, 'business day')} of slack` : 'no needed-by date (set its Due date)' };
  }
}

/** The one-sentence summary under the lozenge. */
function headline(data) {
  const { clock, held, damagesPerDay } = data;
  if (clock.answered) return 'Answered: the reply clock has stopped.';
  const parts = [];
  parts.push(clock.overdue ? `${plural(-clock.left, 'business day')} overdue` : `Reply due ${fmt(clock.due)}`);
  const stuck = held.filter((h) => h.state === 'held' || h.state === 'late');
  if (stuck.length) parts.push(`${stuck[0].state === 'held' ? 'holding up' : 'will hold up'} ${stuck[0].summary}`);
  if (stuck.length && damagesPerDay > 0) parts.push(`${money(damagesPerDay)} a day at risk`);
  return parts.join(' · ');
}

/** RFI raised -> reply due -> work needs it -> notice due, as a progress tracker. */
function chain(data) {
  const { clock, held, delay, today } = data;
  const needed = held.map((h) => h.neededBy).filter(Boolean).sort()[0];
  const steps = [
    { id: 'raised', label: `Raised ${tiny(clock.raised)}`, date: clock.raised },
    { id: 'reply', label: clock.answered ? 'Answered' : `Reply due ${tiny(clock.due)}`, date: clock.answered ? clock.raised : clock.due },
  ];
  if (needed && !clock.answered) steps.push({ id: 'needed', label: `Needed ${tiny(needed)}`, date: needed });
  if (delay && delay.state !== 'sent') steps.push({ id: 'notice', label: `Notice due ${tiny(delay.noticeDue)}`, date: delay.noticeDue });
  if (delay && delay.state === 'sent') steps.push({ id: 'notice', label: 'Notice sent', date: delay.noticeSent });
  let current = false;
  return steps.map((s) => {
    const past = s.date <= today || (s.id === 'reply' && clock.answered);
    let status = past ? 'visited' : 'unvisited';
    if (!past && !current) { status = 'current'; current = true; }
    return { id: s.id, label: s.label, percentageComplete: past ? 100 : 0, status };
  });
}

/** A yes/no confirmation before an action that writes to Jira. */
function Confirm({ open, title, body, yes, onYes, onClose }) {
  return (
    <ModalTransition>
      {open && (
        <Modal onClose={onClose}>
          <ModalHeader><ModalTitle>{title}</ModalTitle></ModalHeader>
          <ModalBody><Text>{body}</Text></ModalBody>
          <ModalFooter>
            <Button appearance="subtle" onClick={onClose}>Cancel</Button>
            <Button appearance="primary" onClick={() => { onClose(); onYes(); }}>{yes}</Button>
          </ModalFooter>
        </Modal>
      )}
    </ModalTransition>
  );
}

/** A clock drawn as a filling bar: how much of a window is used, in words beside it. */
function ClockBar({ used, total, unit, label, done }) {
  if (!total) return null;
  const v = Math.max(0, Math.min(1, used / total));
  const over = used > total;
  return (
    <Stack space="space.050">
      <ProgressBar value={done ? 1 : v} appearance={done ? 'success' : 'default'} ariaLabel={label} />
      <Text size="small" color={over ? 'color.text.danger' : 'color.text.subtle'}>
        {done ? `${label}: done` : over ? `${label}: all ${plural(total, unit)} used, ${plural(used - total, unit)} over` : `${label}: ${used} of ${plural(total, unit)} used`}
      </Text>
    </Stack>
  );
}

/** The delay-event view: notice countdown, money at risk, what happened, and the next step. */
function DelayView({ data, act, busy, note }) {
  const [confirm, setConfirm] = useState(false);
  const { facts, draft } = data;
  const d = facts.delayEvent;
  const sent = d.noticeState === 'sent';
  const passed = d.noticeState === 'passed';
  const urgent = passed || d.noticeState === 'soon';
  return (
    <Stack space="space.200">
      <Box xcss={card}>
        <Stack space="space.050">
          {sent ? (
            <Inline space="space.100" alignBlock="center"><Lozenge appearance="success" isBold>Notice sent</Lozenge><Text>on {fmt(d.noticeSent)}</Text></Inline>
          ) : passed ? (
            <Inline space="space.100" alignBlock="center"><Lozenge appearance="removed" isBold>Deadline passed</Lozenge><Heading size="large">Notice deadline passed</Heading></Inline>
          ) : (
            <Inline space="space.100" alignBlock="baseline">
              <Heading size="xlarge">{plural(d.daysLeftToGiveNotice, 'day')}</Heading>
              <Text>to give notice</Text>
              {urgent && <Lozenge appearance="removed" isBold>urgent</Lozenge>}
            </Inline>
          )}
          {!passed && <ClockBar used={facts.contract.noticeDays - (d.daysLeftToGiveNotice ?? 0)} total={facts.contract.noticeDays} unit="day" label="Notice window" done={sent} />}
          <Text>
            Due <Strong>{fmt(d.noticeDue)}</Strong> · {facts.contract.form}{facts.contract.clause ? ` ${facts.contract.clause}` : ''} · {facts.contract.noticeDays} calendar days from {fmt(d.becameApparent)}
          </Text>
          {facts.delayDamages && !sent && (
            <Text><Strong>{facts.delayDamages.soFar} so far</Strong> · {facts.delayDamages.perDay} a day in delay damages if this pushes out completion</Text>
          )}
        </Stack>
      </Box>

      <Section title="What happened" tip={TIPS.notice}>
        {facts.rfi && (
          <Inline space="space.100" alignBlock="center" shouldWrap>
            <Lozenge appearance={facts.rfi.answered ? 'success' : 'removed'}>{facts.rfi.answered ? 'answered' : 'unanswered'}</Lozenge>
            <Link href={`/browse/${facts.rfi.key}`}>{facts.rfi.key}</Link>
            <Text>{facts.rfi.summary || ''}</Text>
          </Inline>
        )}
        {facts.rfi?.due && (
          <Text>The answer was due {fmt(facts.rfi.due)}{facts.rfi.answered ? '; it has now been answered.' : `; it is ${plural(facts.rfi.businessDaysOverdue, 'business day')} overdue.`}</Text>
        )}
        <Inline space="space.100" alignBlock="center" shouldWrap>
          <Lozenge appearance="removed">held</Lozenge>
          <Link href={`/browse/${facts.heldWork.key}`}>{facts.heldWork.key}</Link>
          <Text>{facts.heldWork.summary || ''}</Text>
        </Inline>
        {facts.heldWork.neededBy && <Text>It needed the answer by {fmt(facts.heldWork.neededBy)}, so the delay became apparent that day.</Text>}
      </Section>

      <Section title="Notice draft">
        <Box xcss={card}>
          {draft?.url ? (
            <Inline space="space.100" alignBlock="center" shouldWrap>
              <Icon glyph="page" label="Confluence page" />
              <Text>Saved to Confluence{draft.savedOn ? ` on ${fmt(draft.savedOn)}` : ''}: <Link href={draft.url} openNewTab>{draft.title || 'open the draft'}</Link></Text>
            </Inline>
          ) : draft ? (
            <Text>Saved as a comment on this work item (Confluence wasn't available).</Text>
          ) : (
            <Inline space="space.100" alignBlock="center" shouldWrap>
              <Icon glyph="rovo-chat" label="Rovo" />
              <Text>No draft yet. Open Rovo, choose <Strong>Site Clock</Strong> and ask: "Draft the delay notice for {data.key}".</Text>
            </Inline>
          )}
        </Box>
      </Section>

      {!sent && (
        <Inline space="space.100" alignBlock="center">
          <Button appearance="primary" isDisabled={busy} onClick={() => setConfirm(true)}>Mark notice sent</Button>
          {busy && <Spinner size="small" label="Saving" />}
        </Inline>
      )}
      {note && <SectionMessage appearance="success"><Text>{note}</Text></SectionMessage>}
      <Confirm
        open={confirm}
        title="Mark the notice as sent?"
        body={`This records today as the day the delay notice for ${data.key} was given, stops the countdown and adds a comment. Do this once the signed notice has gone to the superintendent.`}
        yes="Mark sent"
        onYes={() => act('markNoticeSent', () => 'Recorded: notice sent today. The countdown has stopped.')}
        onClose={() => setConfirm(false)}
      />
      <Text color="color.text.subtlest">{facts.disclaimer}</Text>
    </Stack>
  );
}

/** The RFI view. */
function RfiView({ data, act, busy, note, load }) {
  const [answer, setAnswer] = useState('');
  const { matches, clock, held } = data;
  const refCount = data.refs.spec.length + data.refs.dwg.length;
  const lz = data.lozenge;
  return (
    <Stack space="space.200">
      <Stack space="space.100">
        <Inline space="space.100" alignBlock="center" shouldWrap>
          <Lozenge appearance={lz.type} isBold>{lz.label}</Lozenge>
          <Text><Strong>{headline(data)}</Strong></Text>
        </Inline>
        <ProgressTracker label="RFI timeline" items={chain(data)} spacing="compact" />
        {data.isRfi !== false && <ClockBar used={data.replyDays - clock.left} total={data.replyDays} unit="business day" label="Reply window" done={clock.answered} />}
      </Stack>

      <Section title="Holds up" tip={TIPS.held}>
        {held.length ? (
          held.map((h) => {
            const l = heldLine(h);
            return (
              <Stack key={h.key} space="space.025">
                <Inline space="space.100" alignBlock="center" shouldWrap>
                  <Lozenge appearance={l.appearance} isBold={h.state !== 'ok'}>{l.tag}</Lozenge>
                  <Link href={`/browse/${h.key}`}>{h.key}</Link>
                  <Text>{h.summary}</Text>
                </Inline>
                <Text>{l.text}</Text>
                {data.damagesPerDay > 0 && ['held', 'late'].includes(h.state) && (
                  <Text><Strong>{money(data.damagesPerDay)} a day</Strong> in delay damages if this pushes out completion.</Text>
                )}
              </Stack>
            );
          })
        ) : (
          <Text>No work linked. Link the work this RFI holds up with "blocks" to see its slack.</Text>
        )}
        {data.delay && (
          <Inline space="space.100" alignBlock="center" shouldWrap>
            <Lozenge appearance={data.delay.state === 'sent' ? 'success' : 'removed'} isBold>{data.delay.state === 'sent' ? 'notice sent' : 'delay event'}</Lozenge>
            <Link href={`/browse/${data.delay.key}`}>{data.delay.key}</Link>
            <Text>{data.delay.state === 'sent' ? 'Notice given.' : `Notice due ${fmt(data.delay.noticeDue)}.`}</Text>
          </Inline>
        )}
      </Section>

      <Section title="Answered before?" tip={TIPS.before}>
        {matches.length ? (
          <SectionMessage appearance="warning" title={`Probably answered in ${matches[0].id}: check before sending`}>
            <Stack space="space.150">
              {matches.map((m) => (
                <Stack key={m.id} space="space.050">
                  <Inline space="space.100" alignBlock="center" shouldWrap>
                    <Link href={`/browse/${m.id}`}>{m.id}</Link>
                    <Text>{m.summary.replace(/^RFI-\d+\s*/, '')}</Text>
                  </Inline>
                  <Inline space="space.100" alignBlock="center" shouldWrap>
                    <Lozenge appearance={m.answered ? 'success' : 'default'}>{m.answered ? 'answered' : m.status || 'open'}</Lozenge>
                    <Text>{m.strength} match{m.shared.length ? `: same ${m.shared.join(', ')}` : ''}</Text>
                  </Inline>
                  {m.answer && <Text><Strong>Answer:</Strong> {m.answer}</Text>}
                </Stack>
              ))}
            </Stack>
          </SectionMessage>
        ) : (
          <Text>No earlier RFI in {data.projectKey} asks this.</Text>
        )}
      </Section>

      {(data.spec || []).length > 0 && (
        <Section title="In the spec already?" tip={TIPS.spec}>
          <SectionMessage appearance="information" title={`The spec may already answer this: ${data.spec[0].label}`}>
            <Stack space="space.150">
              {data.spec.map((c) => (
                <Stack key={c.label} space="space.050">
                  <Inline space="space.100" alignBlock="center" shouldWrap>
                    {c.url ? <Link href={c.url} openNewTab>{c.label}</Link> : <Strong>{c.label}</Strong>}
                    <Text>{c.heading.replace(/^\d\d \d\d \d\d\s*/, '')}{c.pageTitle ? ` · ${c.pageTitle}` : ''}</Text>
                  </Inline>
                  <Text>"{c.text.length > 320 ? `${c.text.slice(0, 317)}...` : c.text}"</Text>
                </Stack>
              ))}
              <Text>If it does, answer from the spec and save the designer a question.</Text>
            </Stack>
          </SectionMessage>
        </Section>
      )}

      <Section title="Answer">
        {data.answer ? (
          <Box xcss={card}><Text>{data.answer}</Text></Box>
        ) : clock.answered ? (
          <Text>Marked answered (no answer text recorded).</Text>
        ) : (
          <Stack space="space.100">
            <TextArea id="answer" placeholder="Paste the designer's answer here when it arrives" value={answer} onChange={(e) => setAnswer(e.target.value)} />
            <Inline space="space.100" alignBlock="center">
              <Button appearance="primary" isDisabled={busy || !answer.trim()} onClick={() => act('recordAnswer', () => { setAnswer(''); return 'Answer recorded: the reply clock has stopped and any held-up work is clear.'; }, { answer })}>Record answer</Button>
              {busy && <Spinner size="small" label="Saving" />}
            </Inline>
          </Stack>
        )}
        {note && <SectionMessage appearance="success"><Text>{note}</Text></SectionMessage>}
      </Section>

      {refCount > 0 && (
        <Section title="References">
        {refCount ? (
          <TagGroup>
            {data.refs.spec.map((s) => <Tag key={s} text={`Spec ${s}`} color="blueLight" />)}
            {data.refs.dwg.map((d) => <Tag key={d} text={`Dwg ${d}`} color="purpleLight" />)}
          </TagGroup>
        ) : null}
      </Section>
      )}

      <Box>
        <Button appearance="subtle" iconBefore="refresh" onClick={load}>Refresh</Button>
      </Box>
    </Stack>
  );
}

const App = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);

  const load = useCallback(() => {
    setError(null);
    invoke('getPanel').then(setData).catch((e) => setError(plain(e)));
  }, []);
  useEffect(load, [load]);

  /** Run a resolver action, then reload. */
  const act = async (name, done, payload) => {
    setBusy(true);
    setNote(null);
    try {
      const r = await invoke(name, payload);
      if (done) setNote(done(r));
      load();
    } catch (e) {
      setError(plain(e));
    } finally {
      setBusy(false);
    }
  };

  if (error) {
    return (
      <SectionMessage appearance="error" title="Site Clock couldn't load this work item">
        <Text>{error.replace(/^Error:\s*/, '')}</Text>
        <Button appearance="link" onClick={load}>Try again</Button>
      </SectionMessage>
    );
  }
  if (!data) return <Spinner label="Loading Site Clock" />;

  if (data.kind === 'delay') return <DelayView data={data} act={act} busy={busy} note={note} />;
  if (data.isRfi) return <RfiView data={data} act={act} busy={busy} note={note} load={load} />;

  return (
    <Stack space="space.150">
      <Text>
        Site Clock tracks <Tooltip content={TIPS.rfi}><Text><Strong>RFIs</Strong></Text></Tooltip>, the work they hold up and the contract notice deadlines that follow.
      </Text>
      <Text>Mark this work item as an RFI to check it against earlier RFIs and start its reply clock, or add a sample project to see the whole story.</Text>
      <Inline space="space.100" shouldWrap>
        <Button appearance="primary" isDisabled={busy} onClick={() => act('markAsRfi')}>Mark as RFI</Button>
        <Button isDisabled={busy} onClick={() => act('addSampleRfis', (r) => r.note || `Added the sample project (Tower 3, a made-up building) to ${data.projectKey}: ${r.created} work items${r.opened?.length ? `, including delay event ${r.opened.join(', ')}` : ''}. Open Site Clock in the project sidebar to see it.`)}>
          Add sample project
        </Button>
        {busy && <Spinner size="small" label="Working" />}
      </Inline>
      {note && <SectionMessage appearance="success"><Text>{note}</Text></SectionMessage>}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
