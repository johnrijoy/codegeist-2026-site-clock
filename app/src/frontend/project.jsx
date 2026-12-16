/**
 * Site Clock: the project page (project sidebar, "Site Clock").
 *
 * Tab 1, RFI log: delay events with their notice clocks, then every RFI in the project with its reply clock and
 *   what it holds up, the worst first. "Check now" runs the same check as the daily trigger (comments once on each
 *   late RFI, and opens a delay event when an unanswered RFI holds up work past its needed-by date).
 * Tab 2, Contract settings: reply window, delay-notice period and clause, delay damages per day, the Confluence
 *   space for notice drafts, public holidays. Stored per project in Forge storage.
 *
 * UI Kit only; data from the resolver in src/resolvers.
 */
import React, { useEffect, useState, useCallback } from 'react';
import ForgeReconciler, {
  Box, Button, DynamicTable, EmptyState, HelperMessage, Inline, Label, Link, Lozenge, SectionMessage, Select,
  Spinner, Stack, Strong, Tab, TabList, TabPanel, Tabs, Text, TextArea, Textfield,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { fmt, plural, money } from './format';

/** Sort order: held or late work first, then overdue, then by days left. */
const rank = (r) => {
  if (r.answered) return 1000;
  const worst = Math.min(0, ...r.held.map((h) => ({ held: -40, late: -30, risk: -20 }[h.state] || 0)));
  return worst + (r.left < 0 ? -10 : 0) + r.left / 100;
};

function ClockCell({ r }) {
  if (r.answered) return <Lozenge appearance="success">answered</Lozenge>;
  if (r.left < 0) return <Lozenge appearance="removed" isBold>{plural(-r.left, 'day')} overdue</Lozenge>;
  if (r.left <= 2) return <Lozenge appearance="moved">{plural(r.left, 'day')} left</Lozenge>;
  return <Lozenge appearance="inprogress">{plural(r.left, 'day')} left</Lozenge>;
}

function HeldCell({ r }) {
  if (!r.held.length) return <Text>-</Text>;
  return (
    <Stack space="space.025">
      {r.held.map((h) => {
        const tag = { held: ['removed', 'held now'], late: ['removed', 'will be late'], risk: ['moved', `${plural(h.slack, 'day')} slack`], clear: ['success', 'clear'] }[h.state]
          || ['default', h.slack === null ? 'no date' : `${plural(h.slack, 'day')} slack`];
        return (
          <Inline key={h.key} space="space.050" alignBlock="center" shouldWrap>
            <Lozenge appearance={tag[0]}>{tag[1]}</Lozenge>
            <Link href={`/browse/${h.key}`}>{h.key}</Link>
            <Text>{h.summary}</Text>
          </Inline>
        );
      })}
    </Stack>
  );
}

function NoticeCell({ d }) {
  if (d.state === 'sent') return <Lozenge appearance="success">notice sent</Lozenge>;
  if (d.state === 'passed') return <Lozenge appearance="removed" isBold>deadline passed</Lozenge>;
  return <Lozenge appearance={d.state === 'soon' ? 'removed' : 'moved'} isBold>{plural(d.left, 'day')} to give notice</Lozenge>;
}

function Delays({ delays }) {
  if (!delays.length) return null;
  return (
    <Stack space="space.100">
      <Text><Strong>Delay events</Strong>: work held up by an unanswered RFI, and the contract notice each one needs.</Text>
      <DynamicTable
        head={{ cells: [{ key: 'ev', content: 'Delay event' }, { key: 'clock', content: 'Notice clock' }, { key: 'due', content: 'Notice due' }, { key: 'cost', content: 'Delay damages so far' }] }}
        rows={delays.map((d) => ({
          key: d.key,
          cells: [
            { key: 'ev', content: <Stack space="space.025"><Link href={`/browse/${d.key}`}>{d.key}</Link><Text>{d.summary}</Text></Stack> },
            { key: 'clock', content: <NoticeCell d={d} /> },
            { key: 'due', content: <Text>{fmt(d.noticeDue)}{d.clause ? ` (${d.clause})` : ''}</Text> },
            { key: 'cost', content: <Text>{d.exposure.rate ? `${money(d.exposure.total)} (${plural(d.daysHeld, 'day')} x ${money(d.exposure.rate)})` : '-'}</Text> },
          ],
        }))}
      />
    </Stack>
  );
}

function Log() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);

  const load = useCallback(() => {
    setError(null);
    invoke('getLog').then(setData).catch((e) => setError(String(e.message || e)));
  }, []);
  useEffect(load, [load]);

  const act = async (name, done) => {
    setBusy(true);
    try {
      setNote(done(await invoke(name)));
      load();
    } catch (e) {
      setError(String(e.message || e));
    } finally {
      setBusy(false);
    }
  };

  if (error) return <SectionMessage appearance="error" title="Site Clock couldn't load"><Text>{error}</Text></SectionMessage>;
  if (!data) return <Spinner label="Loading the RFI log" />;

  const rows = [...data.rows].sort((a, b) => rank(a) - rank(b));
  const open = rows.filter((r) => !r.answered);
  const overdue = open.filter((r) => r.left < 0);
  const holding = open.filter((r) => r.held.some((h) => ['held', 'late', 'risk'].includes(h.state)));
  const delays = data.delays || [];
  const pending = delays.filter((d) => d.state !== 'sent');

  if (!rows.length) {
    return (
      <EmptyState
        header="No RFIs in this project yet"
        description='Label a work item "rfi" (or use "Mark as RFI" on its Site Clock panel), or add the sample project to see how it works.'
        primaryAction={<Button appearance="primary" isDisabled={busy} onClick={() => act('addSampleRfis', (r) => r.note || `Added ${r.created} sample work items.`)}>Add sample RFIs</Button>}
      />
    );
  }

  return (
    <Stack space="space.200">
      <Inline space="space.200" alignBlock="center" shouldWrap>
        <Text>{plural(open.length, 'open RFI')}</Text>
        <Lozenge appearance={overdue.length ? 'removed' : 'success'} isBold>{overdue.length} overdue</Lozenge>
        <Lozenge appearance={holding.length ? 'moved' : 'success'} isBold>{holding.length} holding up work</Lozenge>
        <Lozenge appearance={pending.length ? 'removed' : 'success'} isBold>{pending.length} notice{pending.length === 1 ? '' : 's'} to give</Lozenge>
        <Text>Today {fmt(data.today)}; {data.settings.replyDays}-business-day reply window ({data.settings.contractName})</Text>
      </Inline>
      <Inline space="space.100">
        <Button isDisabled={busy} onClick={() => act('runOverdueCheck', (r) => {
          const parts = [];
          if (r.flagged.length) parts.push(`Flagged ${r.flagged.join(', ')} as overdue (one comment each).`);
          if (r.opened.length) parts.push(`Opened delay event${r.opened.length === 1 ? '' : 's'} ${r.opened.join(', ')} with the notice deadline.`);
          return parts.join(' ') || 'Nothing new: no newly overdue RFIs and no newly held-up work.';
        })}>
          Check now
        </Button>
        <Button appearance="subtle" onClick={load}>Refresh</Button>
      </Inline>
      {note && <SectionMessage appearance="information"><Text>{note}</Text></SectionMessage>}
      {data.capped && (
        <SectionMessage appearance="warning"><Text>Showing the newest {data.limit} RFIs. Older ones aren't in this log.</Text></SectionMessage>
      )}
      <Delays delays={delays} />
      <Text><Strong>RFIs</Strong></Text>
      <DynamicTable
        head={{ cells: [{ key: 'rfi', content: 'RFI' }, { key: 'clock', content: 'Reply clock' }, { key: 'due', content: 'Due' }, { key: 'held', content: 'Holds up' }] }}
        rows={rows.map((r) => ({
          key: r.key,
          cells: [
            { key: 'rfi', content: <Stack space="space.025"><Link href={`/browse/${r.key}`}>{r.key}</Link><Text>{r.summary}</Text></Stack> },
            { key: 'clock', content: <ClockCell r={r} /> },
            { key: 'due', content: <Text>{fmt(r.due)}</Text> },
            { key: 'held', content: <HeldCell r={r} /> },
          ],
        }))}
        rowsPerPage={20}
      />
    </Stack>
  );
}

function Settings() {
  const [data, setData] = useState(null);
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    invoke('getSettings').then((d) => {
      setData(d);
      setForm({ ...d.settings, holidays: d.settings.holidays.join('\n') });
    }).catch((e) => setError(String(e.message || e)));
  }, []);

  if (error) return <SectionMessage appearance="error" title="Couldn't load settings"><Text>{error}</Text></SectionMessage>;
  if (!form) return <Spinner label="Loading settings" />;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const forms = Object.keys(data.forms).map((f) => ({ label: f, value: f }));
  const formNote = data.forms[form.contractForm]?.note;

  const pickForm = (opt) => {
    const preset = data.forms[opt.value];
    setForm({ ...form, contractForm: opt.value, noticeDays: preset.noticeDays, noticeClause: preset.clause });
  };
  const save = async () => {
    setSaved(null);
    try {
      const r = await invoke('saveSettings', { settings: form });
      setForm({ ...r.settings, holidays: r.settings.holidays.join('\n') });
      setSaved('Saved. Reply clocks and notice deadlines in this project now use these settings.');
    } catch (e) {
      setError(String(e.message || e));
    }
  };

  return (
    <Stack space="space.200">
      <Box>
        <Label labelFor="contractName">Contract</Label>
        <Textfield id="contractName" value={form.contractName} onChange={set('contractName')} />
      </Box>
      <Box>
        <Label labelFor="replyDays">RFI reply window (business days)</Label>
        <Textfield id="replyDays" type="number" value={String(form.replyDays)} onChange={set('replyDays')} />
        <HelperMessage>How long the designer has to answer an RFI under your contract or consultant agreement.</HelperMessage>
      </Box>
      <Box>
        <Label labelFor="contractForm">Contract form (sets the delay-notice period)</Label>
        <Select id="contractForm" options={forms} value={forms.find((f) => f.value === form.contractForm)} onChange={pickForm} />
        {formNote && <HelperMessage>{formNote}</HelperMessage>}
      </Box>
      <Inline space="space.200" shouldWrap>
        <Box>
          <Label labelFor="noticeDays">Delay notice period (calendar days)</Label>
          <Textfield id="noticeDays" type="number" value={String(form.noticeDays)} onChange={set('noticeDays')} />
        </Box>
        <Box>
          <Label labelFor="noticeClause">Clause</Label>
          <Textfield id="noticeClause" value={form.noticeClause} onChange={set('noticeClause')} />
        </Box>
      </Inline>
      <Inline space="space.200" shouldWrap>
        <Box>
          <Label labelFor="damagesPerDay">Delay damages per day ($)</Label>
          <Textfield id="damagesPerDay" type="number" value={String(form.damagesPerDay || 0)} onChange={set('damagesPerDay')} />
          <HelperMessage>Liquidated damages from the contract. Shows the money at risk on held-up work; 0 hides it.</HelperMessage>
        </Box>
        <Box>
          <Label labelFor="noticeSpaceKey">Confluence space for notice drafts</Label>
          <Textfield id="noticeSpaceKey" value={form.noticeSpaceKey || ''} onChange={set('noticeSpaceKey')} />
          <HelperMessage>Space key, for example PROJ. Blank uses the first space you can see.</HelperMessage>
        </Box>
      </Inline>
      <SectionMessage appearance="warning">
        <Text>Check these against your own contract: special conditions often change notice periods. Site Clock tracks dates; it doesn't give legal advice.</Text>
      </SectionMessage>
      <Box>
        <Label labelFor="holidays">Public holidays skipped by the reply clock (one YYYY-MM-DD per line)</Label>
        <TextArea id="holidays" value={form.holidays} onChange={set('holidays')} />
      </Box>
      <Inline space="space.100" alignBlock="center">
        <Button appearance="primary" onClick={save}>Save settings</Button>
        {saved && <Text>{saved}</Text>}
      </Inline>
    </Stack>
  );
}

const App = () => (
  <Stack space="space.200">
    <Text>RFIs, the work they hold up, and the contract clocks that follow.</Text>
    <Tabs id="site-clock-tabs">
      <TabList>
        <Tab>RFI log</Tab>
        <Tab>Contract settings</Tab>
      </TabList>
      <TabPanel><Box paddingBlock="space.200"><Log /></Box></TabPanel>
      <TabPanel><Box paddingBlock="space.200"><Settings /></Box></TabPanel>
    </Tabs>
  </Stack>
);

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
