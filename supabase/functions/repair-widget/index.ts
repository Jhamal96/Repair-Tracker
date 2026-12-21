// AJD's Wireless Repairs widget endpoint (read-only).
// GET -> new requests waiting for a decision (online repair requests + store orders)
//        and open repair tickets (Checked In, In Repair, Ready Pickup).
// No customer names, phones or emails ever leave this function: only device,
// issue, item, status and times, so the Home Screen widget needs no key.

const URL_BASE = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

const STATUS: Record<string, string> = {
  pending: "Checked In",
  "in-progress": "In Repair",
  completed: "Ready Pickup",
};
const ORDER: Record<string, number> = { completed: 0, "in-progress": 1, pending: 2 };

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...cors },
  });

async function rest(path: string) {
  const res = await fetch(`${URL_BASE}/rest/v1/${path}`, {
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}` },
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}`);
  return res.json();
}

// Trim spaces and cap very long text at a word, with no dots added.
const clip = (s: unknown, n = 140) => {
  const t = String(s ?? "").replace(/\s+/g, " ").trim();
  if (t.length <= n) return t;
  const cut = t.slice(0, n);
  return cut.slice(0, Math.max(cut.lastIndexOf(" "), n / 2)).trim();
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "GET") return json({ error: "Method not allowed" }, 405);

  try {
    const [repairReqs, storeReqs, repairs] = await Promise.all([
      rest("repair_requests?status=eq.pending&select=id,reference_code,make_model,issue,created_at&order=created_at.desc&limit=20"),
      rest("store_purchase_requests?status=eq.pending&select=id,item_title,item_price,quantity,created_at,store_purchase_request_items(item_title,item_price,quantity)&order=created_at.desc&limit=20"),
      rest("repairs?status=in.(pending,in-progress,completed)&select=id,invoice_number,make_model,issue,status,payment_status,created_at,updated_at&order=updated_at.desc&limit=50"),
    ]);

    const requests = [
      ...repairReqs.map((r: any) => ({
        kind: "repair",
        id: r.id,
        ref: r.reference_code ?? null,
        title: clip(r.make_model, 60) || "Repair request",
        detail: clip(r.issue),
        at: r.created_at,
      })),
      ...storeReqs.map((r: any) => {
        const lines = r.store_purchase_request_items?.length
          ? r.store_purchase_request_items
          : [{ item_title: r.item_title, item_price: r.item_price, quantity: r.quantity }];
        const qty = lines.reduce((n: number, l: any) => n + (Number(l.quantity) || 1), 0);
        const total = lines.reduce((n: number, l: any) => n + (Number(l.item_price) || 0) * (Number(l.quantity) || 1), 0);
        return {
          kind: "store",
          id: r.id,
          ref: null,
          title: clip(lines[0]?.item_title, 60) || "Store order",
          detail: lines.length > 1 ? `+${lines.length - 1} more item${lines.length > 2 ? "s" : ""}` : (qty > 1 ? `Qty ${qty}` : ""),
          total: Math.round(total * 100) / 100,
          at: r.created_at,
        };
      }),
    ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

    const open = repairs
      .map((r: any) => ({
        id: r.id,
        ticket: r.invoice_number || null,
        device: clip(r.make_model, 60) || "Device",
        issue: clip(r.issue),
        status: r.status,
        statusLabel: STATUS[r.status] ?? r.status,
        paid: r.payment_status === "paid_in_full",
        at: r.updated_at || r.created_at,
      }))
      .sort((a: any, b: any) => (ORDER[a.status] - ORDER[b.status]) || (Date.parse(b.at) - Date.parse(a.at)));

    return json({
      shop: "AJD's Wireless Repairs",
      updatedAt: new Date().toISOString(),
      counts: {
        newRequests: requests.length,
        repairRequests: repairReqs.length,
        storeOrders: storeReqs.length,
        openRepairs: open.length,
        checkedIn: open.filter((r: any) => r.status === "pending").length,
        inRepair: open.filter((r: any) => r.status === "in-progress").length,
        ready: open.filter((r: any) => r.status === "completed").length,
      },
      requests,
      repairs: open,
      adminUrl: "https://repair.ajdapp.org/",
    });
  } catch (e) {
    return json({ error: String((e as Error).message ?? e) }, 500);
  }
});
