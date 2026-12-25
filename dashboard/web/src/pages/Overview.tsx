import type {State} from '../api';
import {Card, Stat, StatusPill, SampleTag, PlatformDot, Empty} from '../ui';
import {StackedBars, BarList, Legend, Sparkline} from '../charts';
import {baht, compact, int, monthsBack, monthLong, today, ym, ago, dateLabel} from '../format';
import {byMonth, platformSeries, sum, inMonth, change, totalsBy, clipViews} from '../stats';
import {INCOME_SOURCE_LABEL, CLIP_STATUSES, type ClipStatus, type IncomeSource, type Platform} from '../../../server/types';
import {PLATFORM_COLOR, PLATFORM_ORDER} from '../format';
import {costInMonth, platformSources} from '../finance';
import {CommissionCard} from '../Commission';
import {PLATFORM_LABEL} from '../../../server/types';
import {useFeed, todoState, bkkToday, TodoItem, FeedSource} from './Plan';

// Today's own tasks for the owner, from the posting feed.
function TodayCard() {
  const {feed} = useFeed();
  if (!feed) return null;
  const today = bkkToday();
  const items = todoState(feed).filter((t) => !t.done && t.day === today);
  const next = todoState(feed).filter((t) => !t.done && t.day > today).slice(0, 1)[0];
  const full = feed.status.filter((c) => ['facebook', 'instagram', 'youtube', 'tiktok'].every((p) => c[p + '_state'] === 'live')).length;
  return (
    <Card title="งานของคุณวันนี้" sub={<FeedSource feed={feed} />} action={<a href="#/plan">ดูแผนทั้งหมด →</a>}>
      {!feed.todo.length ? (
        <Empty>ยังไม่ได้รับรายการงาน</Empty>
      ) : items.length ? (
        items.map((t, i) => <TodoItem key={i} t={t} />)
      ) : (
        <Empty>วันนี้ไม่มีงานค้าง{next ? ` · งานถัดไป ${next.clip ?? ''} ${next.item}` : ''}</Empty>
      )}
      {feed.status.length > 0 && <p className="muted small">ลงครบ 4 ช่องแล้ว {full} จาก {feed.status.length} คลิป</p>}
    </Card>
  );
}

export function Overview({s}: {s: State}) {
  const months = monthsBack(6);
  const cur = ym(today());
  const prev = months[months.length - 2];
  const incCur = sum(s.income.filter(inMonth(cur)), (i) => i.amount);
  // Compare the month so far with the same days of last month, not with a whole month.
  const day = Number(today().slice(8, 10));
  const samePart = (r: {date: string}) => ym(r.date) === prev && Number(r.date.slice(8, 10)) <= day;
  const incPrev = sum(s.income.filter(samePart), (i) => i.amount);
  const viewsCur = sum(s.views.filter(inMonth(cur)), (v) => v.views);
  const viewsPrev = sum(s.views.filter(samePart), (v) => v.views);
  const incByMonth = months.map((m) => sum(s.income.filter(inMonth(m)), (i) => i.amount));
  const viewsByMonth = months.map((m) => sum(s.views.filter(inMonth(m)), (v) => v.views));
  const costCur = costInMonth(s.expenses, cur);
  const sources = platformSources(s.views);
  const published = s.clips.filter((c) => c.status === 'published');
  const sample = s.hasSample;

  const sixMonthIncome = s.income.filter((i) => ym(i.date) >= months[0]);
  const bySource = totalsBy(sixMonthIncome, (i) => i.source, (i) => i.amount);
  const viewsByPlatform = totalsBy(s.views.filter(inMonth(cur)), (v) => v.platform, (v) => v.views);

  const counts = Object.fromEntries(CLIP_STATUSES.map((st) => [st, 0])) as Record<ClipStatus, number>;
  counts.idea = s.ideas.filter((i) => !i.pickedClipId).length;
  s.clips.forEach((c) => counts[c.status]++);

  const top = published
    .map((c) => ({c, per: clipViews(s.views.filter((v) => v.date >= months[0]), c.id)}))
    .map((x) => ({...x, total: sum(Object.values(x.per), (v) => v)}))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>ภาพรวมช่อง</h1>
          <p>
            {monthLong(cur)} · ข้อมูลถึงวันที่ {day} {sample && <SampleTag />}
          </p>
        </div>
        <div className="head-actions">
          <a className="btn" href="#/import">
            + บันทึกรายได้ / นำเข้า CSV
          </a>
          <a className="btn btn-primary" href="#/studio">
            สั่งทำคลิป
          </a>
        </div>
      </header>

      <TodayCard />

      <div className="stats">
        <Stat
          label="รายได้เดือนนี้"
          value={s.income.length ? baht(incCur) : '–'}
          delta={change(incCur, incPrev)}
          deltaLabel={s.income.length ? `เทียบ ${baht(incPrev)} ช่วงเดียวกันเดือนก่อน` : 'ยังไม่มีรายได้หรือคอมมิชชันในระบบ'}
        >
          <Sparkline values={incByMonth} />
        </Stat>
        <Stat
          label="กำไร/ขาดทุนเดือนนี้"
          value={
            !s.income.length && !s.expenses.length ? '–' : <span className={incCur - costCur < 0 ? 'bad' : incCur - costCur > 0 ? 'ok' : ''}>{incCur - costCur < 0 ? '−' : ''}{baht(Math.abs(incCur - costCur))}</span>
          }
          foot={s.expenses.length ? <a href="#/pnl">ต้นทุนเดือนนี้ {baht(costCur)} →</a> : <a href="#/pnl">ยังไม่ได้ใส่ค่าใช้จ่าย →</a>}
        />
        <Stat label="ยอดวิวเดือนนี้" value={compact(viewsCur)} delta={change(viewsCur, viewsPrev)} deltaLabel="เทียบช่วงเดียวกันเดือนก่อน">
          <Sparkline values={viewsByMonth} color="#00a888" />
        </Stat>
        <Stat label="คลิปที่เผยแพร่" value={int(published.length)} foot={<a href="#/studio">{counts.review} คลิปรอตรวจ →</a>} />
      </div>

      <div className="grid grid-2-1">
        <Card title="รายได้รายเดือน แยกตามแพลตฟอร์ม" sub="6 เดือนล่าสุด (บาท) · ชี้ที่แท่งเพื่อดูรายละเอียด" action={<a href="#/income">ดูทั้งหมด →</a>}>
          <Legend series={platformSeries(s.income.some((i) => i.platform === 'none'))} />
          <StackedBars buckets={byMonth(s.income, months, (i) => i.amount)} series={platformSeries(true)} format={(n) => baht(n)} axisFormat={(n) => compact(n)} highlightLast={cur} />
        </Card>
        <Card title="รายได้มาจากไหน" sub="6 เดือนล่าสุด">
          {Object.keys(bySource).length ? (
            <BarList
              format={(n) => baht(n)}
              rows={(Object.entries(bySource) as [IncomeSource, number][])
                .sort((a, b) => b[1] - a[1])
                .map(([k, v]) => ({key: k, label: INCOME_SOURCE_LABEL[k], value: v}))}
            />
          ) : (
            <Empty>ยังไม่มีรายได้ <a href="#/import">บันทึกรายได้</a></Empty>
          )}
        </Card>
      </div>

      <div className="grid grid-2">
        <CommissionCard s={s} />
        <Card title="แหล่งข้อมูลยอดวิว" action={<a href="#/insights">วิเคราะห์ช่อง →</a>}>
          <ul className="keys">
            {PLATFORM_ORDER.map((p) => (
              <li key={p}>
                <span className={`dot ${sources[p].rows ? 'dot-done' : 'dot-idle'}`} />
                <span>
                  <PlatformDot p={p} />
                  <small>{sources[p].rows ? `${sources[p].rows} แถว · จาก ${sources[p].origins.join(', ')}` : 'ยังไม่เชื่อมต่อ / ยังไม่มียอด'}</small>
                </span>
                <b className={sources[p].rows ? 'ok' : 'muted'}>{sources[p].last ? `ถึง ${dateLabel(sources[p].last!)}` : '–'}</b>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid grid-3">
        <Card title="ยอดวิวเดือนนี้ แยกแพลตฟอร์ม" action={<a href="#/views">ยอดวิวรายคลิป →</a>}>
          {viewsCur ? (
            <BarList
              format={compact}
              rows={PLATFORM_ORDER.filter((p) => viewsByPlatform[p]).map((p) => ({key: p, label: <PlatformDot p={p} />, value: viewsByPlatform[p], color: PLATFORM_COLOR[p]}))}
            />
          ) : (
            <Empty>ยังไม่มียอดวิวเดือนนี้</Empty>
          )}
          {PLATFORM_ORDER.some((p) => !sources[p].rows) && (
            <p className="note">ยังไม่มีข้อมูล: {PLATFORM_ORDER.filter((p) => !sources[p].rows).map((p) => PLATFORM_LABEL[p]).join(', ')} (ไม่ใช่ 0 วิว)</p>
          )}
        </Card>
        <Card title="สถานะการผลิตคลิป" action={<a href="#/studio">ไปที่บอร์ด →</a>}>
          <ol className="pipeline">
            {CLIP_STATUSES.map((st) => (
              <li key={st} className={counts[st] ? '' : 'zero'}>
                <StatusPill s={st} />
                <b>{counts[st]}</b>
              </li>
            ))}
          </ol>
          <RecentJobs s={s} />
        </Card>
        <Card title="คลิปยอดวิวสูงสุด" sub="6 เดือนล่าสุด ทุกแพลตฟอร์ม" action={top.some((t) => t.c.sample) ? <SampleTag /> : undefined}>
          {top.length ? (
            <ol className="toplist">
              {top.map(({c, per, total}, i) => (
                <li key={c.id}>
                  <span className="rank">{i + 1}</span>
                  <a href={`#/clip/${c.id}`}>
                    {c.title}
                  </a>
                  <b>{compact(total)}</b>
                  <div className="mini-stack">
                    {PLATFORM_ORDER.map((p) => (per[p as Platform] ? <i key={p} style={{flex: per[p as Platform], background: PLATFORM_COLOR[p]}} title={`${p} ${int(per[p as Platform])}`} /> : null))}
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <Empty>ยังไม่มีคลิปที่เผยแพร่</Empty>
          )}
        </Card>
      </div>
    </div>
  );
}

function RecentJobs({s}: {s: State}) {
  const jobs = s.jobs.slice(0, 3);
  if (!jobs.length) return null;
  return (
    <div className="recent-jobs">
      <h3>งานล่าสุด</h3>
      {jobs.map((j) => (
        <a key={j.id} href={`#/jobs/${j.id}`} className="recent-job">
          <span className={`dot dot-${j.status}`} />
          <span className="ellipsis">{j.title}</span>
          <small>{ago(j.createdAt)}</small>
        </a>
      ))}
    </div>
  );
}
