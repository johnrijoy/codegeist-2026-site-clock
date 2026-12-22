/**
 * Site Clock: the project page (project sidebar, "Site Clock").
 *
 * Tab 1, RFI log: summary figures (delay damages at risk, notices to give, RFIs holding up work, overdue, open),
 *   then "Needs action" (what to chase, the most urgent and costly first), all RFIs with a chart by state, and the
 *   delay events with their notice clocks. "Check now" runs the same check as the daily trigger (comments once on each
 *   late RFI, and opens a delay event when an unanswered RFI holds up work past its needed-by date).
 * Tab 2, Contract settings: reply window, delay-notice period and clause, delay damages per day, the Confluence
 *   space for notice drafts, public holidays. Stored per project in Forge storage.
 *
 * UI Kit only; data from the resolver in src/resolvers.
 */
import React, { useEffect, useState, useCallback } from 'react';
import ForgeReconciler, {
  Box, Button, DonutChart, DynamicTable, HorizontalBarChart, LineChart, EmptyState, Heading, HelperMessage, Inline, Label, Link, Lozenge,
  SectionMessage, Select, Spinner, Stack, Strong, Tab, TabList, TabPanel, Tabs, Text, TextArea, Textfield, Tooltip, xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { fmt, short, plural, money, TIPS, plain, tiny } from './format';
import { rfiState, rfiLozenge, delayLozenge, nextStep } from '../lib/status';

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
      <Text>Work held up by an unanswered RFI, and the contract notice each one needs.</Text>
      <DynamicTable
        head={{ cells: [{ key: 'ev', content: 'Delay event' }, { key: 'clock', content: 'Notice clock' }, { key: 'due', content: 'Notice due' }, { key: 'cost', content: 'Delay damages so far' }] }}
        rows={delays.map((d) => ({
          key: d.key,
          cells: [
            { key: 'ev', content: <Stack space="space.025"><Link href={`/browse/${d.key}`}>{d.key}</Link><Text>{d.summary}</Text></Stack> },
            { key: 'clock', content: <NoticeCell d={d} /> },
            { key: 'due', content: <Text>{short(d.noticeDue)}{d.clause ? ` (${d.clause})` : ''}</Text> },
            { key: 'cost', content: <Text>{d.exposure.rate ? `${money(d.exposure.total)} (${plural(d.daysHeld, 'day')} x ${money(d.exposure.rate)})` : '-'}</Text> },
          ],
        }))}
      />
    </Stack>
  );
}

const chartBox = xcss({ flexGrow: 1, flexBasis: '360px', minWidth: '300px' });

/** Two charts that answer "what is due first?" and "what does waiting cost?". */
function Outlook({ rows, delays, rate, today }) {
  const pending = delays.filter((d) => d.state !== 'sent' && d.state !== 'passed');
  const items = [
    ...pending.map((d) => ({ who: `${d.key} notice`, days: Math.max(d.left, 0), status: 'Notice: days left', sort: d.left - 0.5 })),
    ...rows.filter((r) => !r.answered).map((r) => ({
      who: `${r.key} reply`,
      days: Math.abs(r.left),
      status: r.left < 0 ? 'Reply: days late' : 'Reply: days left',
      sort: r.left,
    })),
  ].sort((a, b) => a.sort - b.sort).slice(0, 8);
  const start = new Date(`${today}T00:00:00Z`);
  const money14 = rate && pending.length ? Array.from({ length: 15 }, (_, i) => {
    const day = new Date(start.getTime() + i * 86400000).toISOString().slice(0, 10);
    return pending.map((d) => ({ day: tiny(day), cost: rate * ((d.exposure.days || 0) + i), series: d.key }))
      .concat(pending.length > 1 ? [{ day: tiny(day), cost: pending.reduce((s, d) => s + rate * ((d.exposure.days || 0) + i), 0), series: 'Total' }] : []);
  }).flat() : [];
  if (!items.length && !money14.length) return null;
  return (
    <Inline space="space.200" shouldWrap alignBlock="stretch">
      {items.length > 0 && (
        <Box xcss={chartBox}>
          <HorizontalBarChart data={items} xAccessor="who" yAccessor="days" colorAccessor="status" height={280}
            colorPalette={[{ key: 'Reply: days late', value: '#C9372C' }, { key: 'Reply: days left', value: '#1D7AFC' }, { key: 'Notice: days left', value: '#E2B203' }]}
            title="What runs out first" subtitle="Days left on each reply and notice clock (overdue shows days late)" />
        </Box>
      )}
      {money14.length > 0 && (
        <Box xcss={chartBox}>
          <LineChart data={money14} xAccessor="day" yAccessor="cost" colorAccessor="series" height={280}
            title="What waiting costs" subtitle={`Delay damages if nothing changes for 14 days, at ${money(rate)} a day`} />
        </Box>
      )}
    </Inline>
  );
}

/** One summary figure: a big number and a label. */
const tile = xcss({
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  borderRadius: 'border.radius.200',
  padding: 'space.150',
  minWidth: '130px',
});
const moneyTile = xcss({
  borderColor: 'color.border.danger',
  borderStyle: 'solid',
  borderWidth: 'border.width.outline',
  borderRadius: 'border.radius.200',
  padding: 'space.150',
  minWidth: '200px',
  backgroundColor: 'color.background.danger',
});
const Stat = ({ value, label, tip, danger }) => (
  <Box xcss={danger ? moneyTile : tile}>
    <Stack space="space.025">
      <Heading size={danger ? 'xlarge' : 'large'}>{value}</Heading>
      {tip ? <Tooltip content={tip}><Text>{label}</Text></Tooltip> : <Text>{label}</Text>}
    </Stack>
  </Box>
);

/** The "Needs action" list: delay notices and RFIs to chase, the most urgent and most costly first. */
function NeedsAction({ rows, delays, rate }) {
  const items = [
    ...delays.map((d) => ({ ...d, kind: 'delay', noticeDueText: fmt(d.noticeDue) })),
    ...rows.map((r) => ({ ...r, kind: 'rfi', heldText: (r.held.find((h) => h.state === 'held' || h.state === 'late') || {}).summary || '' })),
  ].map((it) => ({ it, step: nextStep(it) })).filter((x) => x.step).sort((a, b) => a.step.weight - b.step.weight);

  if (!items.length) {
    return <SectionMessage appearance="success" title="Nothing needs action today"><Text>No overdue RFIs, no held-up work and no notices to give.</Text></SectionMessage>;
  }
  return (
    <DynamicTable
      head={{ cells: [{ key: 'item', content: 'Work item' }, { key: 'state', content: 'State' }, { key: 'do', content: 'What to do' }, { key: 'cost', content: 'At stake' }] }}
      rows={items.map(({ it, step }) => {
        const lz = it.kind === 'delay' ? delayLozenge(it) : rfiLozenge(it, it.held);
        const stake = it.kind === 'delay'
          ? (it.exposure.rate ? `${money(it.exposure.total)} so far` : '-')
          : (rate && rfiState(it, it.held) === 'holding' ? `${money(rate)} a day` : '-');
        return {
          key: it.key,
          cells: [
            { key: 'item', content: <Stack space="space.025"><Link href={`/browse/${it.key}`}>{it.key}</Link><Text>{it.summary}</Text></Stack> },
            { key: 'state', content: <Lozenge appearance={lz.type} isBold>{lz.label}</Lozenge> },
            { key: 'do', content: (
              <Stack space="space.050">
                <Text>{step.text}</Text>
                <Link href={`/browse/${it.key}`}>{it.kind === 'delay' ? (it.state === 'sent' ? 'Open the delay event' : 'Open it and draft the notice') : 'Open the RFI'}</Link>
              </Stack>
            ) },
            { key: 'cost', content: stake === '-' ? <Text color="color.text.subtlest">-</Text> : <Text><Strong>{stake}</Strong></Text> },
          ],
        };
      })}
    />
  );
}

const card = xcss({
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  borderRadius: 'border.radius.200',
  padding: 'space.150',
});

/** The guided tour: each feature in one line, where to find it, and (with the sample) a link to the work item that shows it. */
function Tour({ rows, delays, projectKey }) {
  const find = (p) => rows.find((r) => r.summary.startsWith(p));
  const held = rows.find((r) => !r.answered && (r.held || []).some((h) => h.state === 'held' || h.state === 'late')) || find('RFI-019');
  const spec = find('RFI-021');
  const dup = find('RFI-022');
  const d = delays[0];
  const steps = [
    { title: 'Money at risk and what to do next', text: 'The tiles above add up the delay damages at risk. The Needs action tab lists what to do, most urgent first: notices to give, then RFIs to chase.' },
    { title: 'Reply clock and held-up work', text: 'Every work item labelled "rfi" gets a reply clock in business days. Its side panel (Apps → Site Clock) shows the work it holds up, the slack left and what each day of delay costs. The label beside the title shows the state, so you don\'t need to open it.', item: held },
    { title: 'Delay event and its notice deadline', text: 'When an unanswered RFI holds up work past the date it needed the answer, Site Clock opens a delay event. It counts down to the contract notice deadline and shows the clause, the damages so far and a "Mark notice sent" button.', item: d },
    { title: 'Already answered in the spec?', text: 'Site Clock reads the project spec pages in Confluence and quotes the clause that probably answers an open RFI, so the question may not need to go to the designer.', item: spec },
    { title: 'Asked before?', text: 'Each new RFI is compared with earlier ones, on wording, spec sections and drawing numbers. If it repeats one, the panel shows the earlier answer.', item: dup },
    { title: 'Rovo drafts the notice', text: `Open Rovo, choose the Site Clock agent and ask: "Draft the delay notice for ${d ? d.key : 'the delay event'}". It writes from Site Clock's facts and saves an unpublished Confluence draft for review.`, item: d },
    { title: 'Search and automate in Jira', text: `The state is searchable with JQL: siteClockState = holding, or siteClockKind = delay AND siteClockNoticeDue <= 30d. Use it in filters, boards and automation. The agent\'s four actions are also MCP tools, so Claude and other AI clients can use them.`, href: `/issues/?jql=${encodeURIComponent(`project = ${projectKey} AND siteClockState = holding`)}`, link: 'Run the search' },
  ];
  return (
    <Stack space="space.150">
      <Text>Seven things Site Clock does, and where to see each one.{d ? ' The links open the sample work items.' : ' Add the sample project to get links to examples.'}</Text>
      {steps.map((st, i) => (
        <Box key={st.title} xcss={card}>
          <Stack space="space.050">
            <Inline space="space.100" alignBlock="center" shouldWrap>
              <Lozenge appearance="new">{i + 1}</Lozenge>
              <Heading size="xsmall">{st.title}</Heading>
            </Inline>
            <Text>{st.text}</Text>
            {st.item && <Link href={`/browse/${st.item.key}`}>Open {st.item.key}: {st.item.summary}</Link>}
            {st.href && <Link href={st.href}>{st.link}</Link>}
          </Stack>
        </Box>
      ))}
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
    invoke('getLog').then(setData).catch((e) => setError(plain(e)));
  }, []);
  useEffect(load, [load]);

  const act = async (name, done) => {
    setBusy(true);
    setNote(null);
    try {
      setNote(done(await invoke(name)));
      load();
    } catch (e) {
      setError(plain(e));
    } finally {
      setBusy(false);
    }
  };

  if (error) {
    return (
      <SectionMessage appearance="error" title="Site Clock couldn't load this project">
        <Text>{error.replace(/^Error:\s*/, '')}</Text>
        <Button appearance="link" onClick={load}>Try again</Button>
      </SectionMessage>
    );
  }
  if (!data) return <Spinner label="Loading the RFI log" />;

  const rows = [...data.rows].sort((a, b) => rank(a) - rank(b));
  const open = rows.filter((r) => !r.answered);
  const overdue = open.filter((r) => r.left < 0);
  const holding = open.filter((r) => rfiState(r, r.held) === 'holding');
  const delays = data.delays || [];
  const pending = delays.filter((d) => d.state !== 'sent');
  const rate = data.settings.damagesPerDay || 0;
  const atRisk = pending.reduce((sum, d) => sum + d.exposure.total, 0);
  const sample = rows.some((r) => /^RFI-0(19|21|22)\b/.test(r.summary));

  if (!rows.length) {
    return (
      <EmptyState
        header="Track RFIs and the delays they cause"
        description='Site Clock starts a reply clock on every RFI and shows the work each one holds up. If a late answer stops that work, it opens a delay event with the contract notice deadline. Label a work item "rfi" to start, or add the sample project (Tower 3, a made-up building) to see it all in one click.'
        primaryAction={<Button appearance="primary" isDisabled={busy} onClick={() => act('addSampleRfis', (r) => r.note || `Added the sample project: ${r.created} work items. The Start here tab is a 2-minute tour${r.spec ? `, and the spec page "${r.spec.title}" in Confluence.` : '. Confluence has no space yet, so the sample spec page isn\'t there. Create a space in Confluence (notice drafts go there too) and the spec page is added the next time you open an RFI.'}`)}>Add sample project</Button>}
      />
    );
  }

  const byState = [
    { state: 'Holding up work', n: holding.length },
    { state: 'Overdue', n: overdue.length - overdue.filter((r) => holding.includes(r)).length },
    { state: 'Open, on time', n: open.length - overdue.length - holding.filter((r) => !overdue.includes(r)).length },
    { state: 'Answered', n: rows.length - open.length },
  ].filter((x) => x.n > 0);

  return (
    <Stack space="space.200">
      <Inline space="space.150" shouldWrap alignBlock="stretch">
        <Stat danger={atRisk > 0} value={rate ? money(atRisk) : '-'} label={rate ? `delay damages at risk so far${pending.length ? `, ${money(rate)} a day` : ''}` : 'set delay damages in Contract settings'} tip={TIPS.damages} />
        <Stat value={pending.length} label={pending.length === 1 ? 'notice to give' : 'notices to give'} tip={TIPS.notice} />
        <Stat value={holding.length} label="RFIs holding up work" tip={TIPS.held} />
        <Stat value={overdue.length} label="RFIs overdue" tip={TIPS.reply} />
        <Stat value={open.length} label="open RFIs" tip={TIPS.rfi} />
      </Inline>
      <Inline space="space.100" alignBlock="center" shouldWrap>
        <Button isDisabled={busy} onClick={() => act('runOverdueCheck', (r) => {
          const parts = [];
          if (r.flagged.length) parts.push(`Flagged ${r.flagged.join(', ')} as overdue (one comment each).`);
          if (r.opened.length) parts.push(`Opened delay event${r.opened.length === 1 ? '' : 's'} ${r.opened.join(', ')} with the notice deadline.`);
          return parts.join(' ') || 'Checked: no newly overdue RFIs and no newly held-up work.';
        })}>
          Check now
        </Button>
        <Button appearance="subtle" onClick={load}>Refresh</Button>
        {busy && <Spinner size="small" label="Checking" />}
        <Text color="color.text.subtle">Today {fmt(data.today)} · {data.settings.contractName} · {data.settings.replyDays}-business-day reply window · checked daily</Text>
      </Inline>
      {note && <SectionMessage appearance="success"><Text>{note}</Text></SectionMessage>}
      <Outlook rows={rows} delays={delays} rate={rate} today={data.today} />
      {data.capped && (
        <SectionMessage appearance="warning"><Text>Showing the newest {data.limit} RFIs. Older ones aren't in this log.</Text></SectionMessage>
      )}
      <Tabs id="site-clock-log-tabs">
        <TabList>
          {sample && <Tab>Start here: tour</Tab>}
          <Tab>Needs action</Tab>
          <Tab>All RFIs ({rows.length})</Tab>
          <Tab>Delays and notices ({delays.length})</Tab>
          {!sample && <Tab>How it works</Tab>}
        </TabList>
        {sample && <TabPanel><Box paddingBlock="space.150"><Tour rows={rows} delays={delays} projectKey={data.projectKey} /></Box></TabPanel>}
        <TabPanel>
          <Box paddingBlock="space.150"><NeedsAction rows={rows} delays={delays} rate={rate} /></Box>
        </TabPanel>
        <TabPanel>
          <Box paddingBlock="space.150">
            <Stack space="space.200">
              {byState.length > 1 && (
                <Box xcss={xcss({ maxWidth: '520px' })}>
                  <DonutChart data={byState} labelAccessor="state" valueAccessor="n" colorAccessor="state" title="RFIs by state" height={240} />
                </Box>
              )}
              <DynamicTable
                head={{ cells: [{ key: 'rfi', content: 'RFI' }, { key: 'clock', content: 'Reply clock' }, { key: 'due', content: 'Reply due' }, { key: 'held', content: 'Holds up' }] }}
                rows={rows.map((r) => ({
                  key: r.key,
                  cells: [
                    { key: 'rfi', content: <Stack space="space.025"><Link href={`/browse/${r.key}`}>{r.key}</Link><Text>{r.summary}</Text></Stack> },
                    { key: 'clock', content: <ClockCell r={r} /> },
                    { key: 'due', content: <Text>{short(r.due)}</Text> },
                    { key: 'held', content: <HeldCell r={r} /> },
                  ],
                }))}
                rowsPerPage={20}
              />
            </Stack>
          </Box>
        </TabPanel>
        <TabPanel>
          <Box paddingBlock="space.150">
            {delays.length ? <Delays delays={delays} /> : (
              <Text>No delay events yet. Site Clock opens one when an unanswered RFI holds up work past the date it needed the answer.</Text>
            )}
          </Box>
        </TabPanel>
        {!sample && <TabPanel><Box paddingBlock="space.150"><Tour rows={rows} delays={delays} projectKey={data.projectKey} /></Box></TabPanel>}
      </Tabs>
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
    }).catch((e) => setError(plain(e)));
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
      setError(plain(e));
    }
  };

  const Group = ({ title, text, children }) => (
    <Box xcss={card}>
      <Stack space="space.150">
        <Stack space="space.025">
          <Heading size="xsmall">{title}</Heading>
          {text && <Text color="color.text.subtle">{text}</Text>}
        </Stack>
        {children}
      </Stack>
    </Box>
  );

  return (
    <Stack space="space.200">
      <Group title="Contract" text="The contract form sets the delay-notice period and clause. Special conditions often change them: check yours.">
        <Box>
          <Label labelFor="contractName">Contract name</Label>
          <Textfield id="contractName" value={form.contractName} onChange={set('contractName')} />
        </Box>
        <Box>
          <Label labelFor="contractForm">Contract form</Label>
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
      </Group>
      <Group title="RFI reply clock" text="Counted in business days: weekends and these public holidays are skipped.">
        <Box>
          <Label labelFor="replyDays">Reply window (business days)</Label>
          <Textfield id="replyDays" type="number" value={String(form.replyDays)} onChange={set('replyDays')} />
          <HelperMessage>How long the designer has to answer, under your contract or consultant agreement.</HelperMessage>
        </Box>
        <Box>
          <Label labelFor="holidays">Public holidays (one YYYY-MM-DD per line)</Label>
          <TextArea id="holidays" value={form.holidays} onChange={set('holidays')} />
        </Box>
      </Group>
      <Group title="Money at stake">
        <Box>
          <Label labelFor="damagesPerDay">Delay damages per day ($)</Label>
          <Textfield id="damagesPerDay" type="number" value={String(form.damagesPerDay || 0)} onChange={set('damagesPerDay')} />
          <HelperMessage>Liquidated damages from the contract. Shows the money at risk on held-up work; 0 hides it.</HelperMessage>
        </Box>
      </Group>
      <Group title="Confluence" text="Where Rovo saves delay-notice drafts. Site Clock also reads spec pages here for the spec check.">
        <Box>
          <Label labelFor="noticeSpaceKey">Space key</Label>
          <Textfield id="noticeSpaceKey" value={form.noticeSpaceKey || ''} onChange={set('noticeSpaceKey')} />
          <HelperMessage>For example PROJ. Blank uses the first space you can see.</HelperMessage>
        </Box>
      </Group>
      <Inline space="space.100" alignBlock="center">
        <Button appearance="primary" onClick={save}>Save settings</Button>
      </Inline>
      {saved && <SectionMessage appearance="success"><Text>{saved}</Text></SectionMessage>}
      <Text color="color.text.subtlest">Site Clock tracks dates from these settings. It doesn't give legal advice.</Text>
    </Stack>
  );
}

const hero = xcss({
  backgroundColor: 'color.background.neutral.subtle',
  borderColor: 'color.border',
  borderStyle: 'solid',
  borderWidth: 'border.width',
  borderRadius: 'border.radius.300',
  padding: 'space.200',
});
const Arrow = () => <Text color="color.text.subtlest">→</Text>;

const App = () => (
  <Stack space="space.200">
    <Box xcss={hero}>
      <Stack space="space.100">
        <Heading size="medium">No claim lost to a missed date</Heading>
        <Text>Site Clock follows each RFI from question to answer, shows the work a late answer holds up, and counts down the contract notice deadline that follows, with the money at stake.</Text>
        <Inline space="space.100" alignBlock="center" shouldWrap>
          <Lozenge appearance="inprogress" isBold>RFI reply clock</Lozenge>
          <Arrow />
          <Lozenge appearance="moved" isBold>Held-up work</Lozenge>
          <Arrow />
          <Lozenge appearance="removed" isBold>Notice deadline</Lozenge>
          <Arrow />
          <Lozenge appearance="new" isBold>Rovo drafts the notice</Lozenge>
        </Inline>
      </Stack>
    </Box>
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
