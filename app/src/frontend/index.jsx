/**
 * Site Clock: the issue panel shown on Jira work items.
 *
 * For an RFI (a work item with the "rfi" label) it shows:
 *   1. "Possibly answered before": earlier RFIs asking the same question, with their answers
 *   2. the reply clock: due date in business days and how many are left
 *   3. the spec sections and drawings the RFI refers to
 * For any other work item it offers to mark it as an RFI, or to add the sample RFI log.
 *
 * UI Kit only (components from @forge/react); all data comes from the resolver in src/resolvers.
 */
import React, { useEffect, useState, useCallback } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  Heading,
  Inline,
  Link,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Strong,
  Tag,
  TagGroup,
  Text,
} from '@forge/react';
import { invoke } from '@forge/bridge';

/** Lozenge colour and words for the reply clock. */
function clockLozenge(clock) {
  if (clock.answered) return { appearance: 'success', text: 'Answered' };
  if (clock.left < 0) return { appearance: 'removed', text: `${-clock.left} business days overdue` };
  if (clock.left <= 2) return { appearance: 'moved', text: `${clock.left} business days left` };
  return { appearance: 'inprogress', text: `${clock.left} business days left` };
}

/** Human date, e.g. "Thu 31 Dec 2026". */
const fmt = (isoDate) =>
  new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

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

  /** Run a resolver action, then reload the panel. */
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

  // Not an RFI yet: explain and offer the two ways in.
  if (!data.isRfi) {
    return (
      <Stack space="space.150">
        <Text>Site Clock tracks RFIs. Mark this work item as an RFI to check it against earlier RFIs and start its reply clock.</Text>
        <Inline space="space.100">
          <Button appearance="primary" isDisabled={busy} onClick={() => act('markAsRfi')}>Mark as RFI</Button>
          <Button isDisabled={busy} onClick={() => act('addSampleRfis', (r) => r.note || `Added ${r.created} sample RFIs to ${data.projectKey}.`)}>
            Add sample RFIs
          </Button>
        </Inline>
        {note && <SectionMessage appearance="information"><Text>{note}</Text></SectionMessage>}
      </Stack>
    );
  }

  const { matches, clock } = data;
  const lz = clockLozenge(clock);
  const refCount = data.refs.spec.length + data.refs.dwg.length;

  return (
    <Stack space="space.200">
      {/* 1. Answered before? The moment that saves a week. */}
      {matches.length ? (
        <SectionMessage appearance="warning" title={`Possibly answered before in ${matches[0].id}`}>
          <Stack space="space.150">
            {matches.map((m) => (
              <Stack key={m.id} space="space.050">
                <Inline space="space.100" alignBlock="center">
                  <Link href={`/browse/${m.id}`} openNewTab={false}>{m.id}</Link>
                  <Text>{m.summary.replace(/^RFI-\d+\s*/, '')}</Text>
                </Inline>
                <Inline space="space.100" alignBlock="center">
                  <Lozenge appearance={m.answered ? 'success' : 'default'}>{m.answered ? 'answered' : m.status || 'open'}</Lozenge>
                  <Text>Match {Math.round(Math.min(m.score, 1) * 100)}%{m.shared.length ? `, same ${m.shared.join(', ')}` : ''}</Text>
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
        <Inline space="space.100" alignBlock="center">
          <Lozenge appearance={lz.appearance} isBold>{lz.text}</Lozenge>
          <Text>Due {fmt(clock.due)}</Text>
        </Inline>
        <Text>
          Raised {fmt(clock.raised)}
          {clock.dueFromField ? ', due date set on the work item' : `; ${clock.replyDays} business days, weekends and SA public holidays skipped`}
        </Text>
      </Stack>

      {/* 3. References found in the question. */}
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
