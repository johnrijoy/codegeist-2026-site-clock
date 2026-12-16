/**
 * Site Clock: the RFI view on a Jira work item.
 *
 * Used by two modules: the issue panel (main column) and the issue context panel (right side, shown on every work
 * item without being added by hand). For an RFI (a work item with the "rfi" label) it shows:
 *   1. "Possibly answered before": earlier RFIs asking the same question, with their answers
 *   2. the reply clock: due date in business days and how many are left
 *   3. what the RFI holds up: blocked work, its needed-by date and the slack left
 *   4. the spec sections and drawings the RFI refers to
 * For any other work item it offers to mark it as an RFI, or to add the sample project.
 *
 * UI Kit only (components from @forge/react); all data comes from the resolver in src/resolvers.
 */
import React, { useEffect, useState, useCallback } from 'react';
import ForgeReconciler, {
  Box, Button, Heading, Inline, Link, Lozenge, SectionMessage, Spinner, Stack, Strong, Tag, TagGroup, Text,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { fmt, plural } from './format';

/** Lozenge colour and words for the reply clock. */
function clockLozenge(clock) {
  if (clock.answered) return { appearance: 'success', text: 'Answered' };
  if (clock.left < 0) return { appearance: 'removed', text: `${plural(-clock.left, 'business day')} overdue` };
  if (clock.left <= 2) return { appearance: 'moved', text: `${plural(clock.left, 'business day')} left` };
  return { appearance: 'inprogress', text: `${plural(clock.left, 'business day')} left` };
}

/** Lozenge and sentence for one piece of held-up work. */
function heldLine(h) {
  switch (h.state) {
    case 'clear': return { appearance: 'success', tag: 'clear', text: 'RFI answered' };
    case 'held': return { appearance: 'removed', tag: 'held now', text: `needed ${fmt(h.neededBy)}, still no answer` };
    case 'late': return { appearance: 'removed', tag: 'will be late', text: `needed ${fmt(h.neededBy)}: the answer is due ${plural(-h.slack, 'business day')} after that` };
    case 'risk': return { appearance: 'moved', tag: 'at risk', text: `needed ${fmt(h.neededBy)}, ${plural(h.slack, 'business day')} of slack` };
    default: return { appearance: 'default', tag: 'ok', text: h.neededBy ? `needed ${fmt(h.neededBy)}, ${plural(h.slack, 'business day')} of slack` : 'no needed-by date (set its Due date)' };
  }
}

const App = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);

  const load = useCallback(() => {
    setError(null);
    invoke('getPanel').then(setData).catch((e) => setError(String(e.message || e)));
  }, []);
  useEffect(load, [load]);

  /** Run a resolver action, then reload. */
  const act = async (name, done) => {
    setBusy(true);
    try {
      const r = await invoke(name);
      if (done) setNote(done(r));
      load();
    } catch (e) {
      setError(String(e.message || e));
    } finally {
      setBusy(false);
    }
  };

  if (error) return <SectionMessage appearance="error" title="Site Clock couldn't load"><Text>{error}</Text></SectionMessage>;
  if (!data) return <Spinner label="Loading Site Clock" />;

  if (!data.isRfi) {
    return (
      <Stack space="space.150">
        <Text>Site Clock tracks RFIs. Mark this work item as an RFI to check it against earlier RFIs and start its reply clock.</Text>
        <Inline space="space.100" shouldWrap>
          <Button appearance="primary" isDisabled={busy} onClick={() => act('markAsRfi')}>Mark as RFI</Button>
          <Button isDisabled={busy} onClick={() => act('addSampleRfis', (r) => r.note || `Added the sample project to ${data.projectKey}: ${r.created} work items. Open the Site Clock page in the project sidebar to see the RFI log.`)}>
            Add sample RFIs
          </Button>
        </Inline>
        {busy && <Spinner label="Working" />}
        {note && <SectionMessage appearance="information"><Text>{note}</Text></SectionMessage>}
      </Stack>
    );
  }

  const { matches, clock, held } = data;
  const lz = clockLozenge(clock);
  const refCount = data.refs.spec.length + data.refs.dwg.length;

  return (
    <Stack space="space.200">
      {/* 1. Answered before? */}
      {matches.length ? (
        <SectionMessage appearance="warning" title={`Possibly answered before in ${matches[0].id}`}>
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
        <SectionMessage appearance="success" title="No earlier RFI asks this"><Text>Checked against the other RFIs in {data.projectKey}.</Text></SectionMessage>
      )}

      {/* 2. Reply clock. */}
      <Stack space="space.050">
        <Heading size="small">Reply clock</Heading>
        <Inline space="space.100" alignBlock="center" shouldWrap>
          <Lozenge appearance={lz.appearance} isBold>{lz.text}</Lozenge>
          <Text>Due {fmt(clock.due)}</Text>
        </Inline>
        <Text>
          Raised {fmt(clock.raised)}
          {clock.dueFromField ? '; due date set by hand on the work item' : `; ${data.replyDays} business days, weekends and public holidays skipped`}
        </Text>
      </Stack>

      {/* 3. What it holds up. */}
      <Stack space="space.050">
        <Heading size="small">Holds up</Heading>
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
              </Stack>
            );
          })
        ) : (
          <Text>No work linked. Link the work this RFI holds up with "blocks" to see its slack.</Text>
        )}
      </Stack>

      {/* 4. References found in the question. */}
      <Stack space="space.050">
        <Heading size="small">References</Heading>
        {refCount ? (
          <TagGroup>
            {data.refs.spec.map((s) => <Tag key={s} text={`Spec ${s}`} color="blueLight" />)}
            {data.refs.dwg.map((d) => <Tag key={d} text={`Dwg ${d}`} color="purpleLight" />)}
          </TagGroup>
        ) : (
          <Text>No spec sections or drawing numbers found in this RFI.</Text>
        )}
      </Stack>

      <Box>
        <Button appearance="subtle" onClick={load}>Refresh</Button>
      </Box>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
