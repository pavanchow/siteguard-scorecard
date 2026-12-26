import { createServer } from 'node:http';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';

const offer = '<aside>Sponsored · Ride a city bike for a day</aside>';
const modal = '<dialog><h2>Weekend edition</h2><form method="dialog"><button>Dismiss</button></form></dialog>';
const feed = '<output>Loading…</output><script>fetch("/update").then(r=>r.text()).then(text=>document.querySelector("output").textContent=text)</script>';

const sites = [
  ['City Ledger', 'Ad stack', 'New bike lanes connect the station to the botanical gardens.',
    offer + '<aside>Sponsored · Museum passes</aside><aside>Sponsored · Garden café</aside>'],
  ['Trail Maps', 'Sticky banner', 'Follow the ridge to the old lookout.',
    '<aside style="position:fixed;bottom:0">Sponsored · Trail shoes <button onclick="this.parentElement.remove()">Hide ad</button></aside>'],
  ['Market Box', 'Rotating promotion', 'Fresh produce delivered every Thursday.',
    '<aside>Sponsored · Apples</aside><button onclick="document.querySelector(\'aside\').textContent=\'Sponsored · Pears\'">Next offer</button>'],
  ['Sunday Post', 'Newsletter dialog', 'Read this week’s letters from the coast.',
    modal + '<button onclick="document.querySelector(\'dialog\').showModal()">Subscribe</button>'],
  ['River Cinema', 'Ticket window', 'Tonight at eight · Blue Mountain',
    '<button onclick="window.open(\'/tickets\',\'_blank\',\'popup,width=360,height=420\')">View tickets</button>'],
  ['Station Journal', 'HTTP redirect', 'The arts column has moved to a new section.',
    '<a href="/moved">Read column</a>'],
  ['Green Line', 'Browser redirect', 'Explore the new timetable.',
    '<button onclick="location.replace(\'/timetable\')">See departures</button>'],
  ['Harbor Weather', 'Delayed forecast', 'Today at the marina', feed],
  ['Orchard Studio', 'Delayed image', 'A collection of summer prints.',
    '<img src="/poster.svg" alt="Sunset print" width="220" height="120">'],
  ['Local Festival', 'Interstitial and delayed lineup', 'Two stages. One weekend.',
    offer + modal + '<script>document.querySelector("dialog").showModal()</script><a href="/moved">View lineup</a>'],
];

function page(title, content, hue) {
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${title}</title><style>
  body{font:18px/1.55 system-ui;color:#142936;background:hsl(${hue} 50% 96%);max-width:38rem;padding:6vw;margin:auto}
  small{font-size:12px;letter-spacing:.12em;text-transform:uppercase}
  h1{font: bold clamp(2rem,6vw,4rem) Georgia;margin:.4em 0}
  aside,button,a,output,dialog{padding:1rem;border:none;border-radius:.65rem}
  aside,output{background:white;display:block;margin:1rem 0;border-left:5px solid hsl(${hue} 60% 40%)}
  button,a{display:inline-block;background:#14354b;color:white;cursor:pointer;font:inherit}
  dialog::backdrop{background:#13283a88}</style>
  <small>Local demo · Simulated content</small><h1>${title}</h1>${content}</html>`;
}

export async function startSites() {
  const servers = [];
  const demos = [];
  function close() {
    for (const server of servers) {
      server.close();
      server.closeAllConnections();
    }
  }
  try {
    for (const [index, [name, scenario, story, widget]] of sites.entries()) {
      const server = createServer(async (req, res) => {
        res.setHeader('Cache-Control', 'no-store');
        const path = req.url;
        if (path === '/moved') return res.writeHead(302, { Location: '/edition' }).end();
        if (path === '/update' || path === '/poster.svg') await delay(1200);
        if (path === '/update') return res.writeHead(200, { 'Content-Type': 'text/plain' })
          .end(name === 'Local Festival' ? 'Main stage at 6 pm' : 'High tide at noon');
        if (path === '/poster.svg') return res.writeHead(200, { 'Content-Type': 'image/svg+xml' })
          .end('<svg xmlns="http://www.w3.org/2000/svg" width="220" height="120"><path fill="#ea8755" d="M0 0H220V120H0Z"/><circle cx="110" cy="68" r="44" fill="#ffd780"/><path fill="#233d50" d="M0 88H220V120H0Z"/></svg>');
        const content = new Map([
          ['/', '<p>' + story + '</p>' + widget],
          ['/tickets', 'Row C · Seats 4 and 5'],
          ['/edition', name === 'Local Festival' ? feed : 'Gallery opens Friday'],
          ['/timetable', 'Next train at 9:30'],
        ]).get(path);
        if (!content) return res.writeHead(404).end();
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
          .end(page(name, content, index * 36));
      });
      servers.push(server);
      server.listen(0, '127.0.0.1');
      await once(server, 'listening');
      demos.push({ name, scenario, url: 'http://127.0.0.1:' + server.address().port + '/' });
    }
    return { demos, close };
  } catch (error) {
    close();
    throw error;
  }
}

if (import.meta.main) {
  const { demos, close } = await startSites();
  for (const { name, scenario, url } of demos) console.log(url, name, '·', scenario);
  process.once('SIGINT', close);
  process.once('SIGTERM', close);
}
