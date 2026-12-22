import { HeadingHelp } from "@/components/HeadingHelp";
import { ReportTable } from "@/components/ReportTable";
import { readReportLayout } from "@/app/admin/analytics/actions";
import { emailReportRows } from "@/lib/data/email-sends";
import { emailRateBase, emailRateLabel } from "@/lib/email-report";
import { requireStaff } from "@/lib/session";
import { notFound } from "next/navigation";

const COLUMNS = ["title", "sent", "opens", "delivered", "openRate", "clicks", "spam", "clickRate", "bounces", "bounceRate", "hardRate", "hard", "softRate", "soft", "replyRate", "replies", "unsubscribes"];

export default async function EmailReportPage() {
  const { person, caps } = await requireStaff();
  if (!caps.has("pages.publish") && !caps.has("install.settings") && !caps.has("operators.manage")) notFound();
  const rows = await emailReportRows().catch(() => []);
  const layout = await readReportLayout(person.id, "email", COLUMNS, "sent", "desc");
  return (
    <main>
      <HeadingHelp title="Email" text="Each row is one email. The counts add up everyone it was sent to. Opens and clicks count a person once. Open rate and click rate use delivered messages when Resend has reported delivery, and sent messages until then. Replies stay at zero because this site does not receive mail. Resend reports delivery, bounces, and spam at no extra charge." />
      <ReportTable
        report="email"
        layout={layout}
        rows={rows}
        empty="No emails have been sent yet."
        search
        searchLabel="Email name"
        haystack={(row) => row.title}
        rowKey={(row) => row.id}
        columns={[
          { key: "title", label: "Email name", sort: (row) => row.title, cell: (row) => row.title },
          { key: "sent", label: "Sent", sort: (row) => row.sent, cell: (row) => String(row.sent) },
          { key: "opens", label: "Opens", sort: (row) => row.opens, cell: (row) => String(row.opens) },
          { key: "delivered", label: "Delivered", sort: (row) => row.delivered, cell: (row) => String(row.delivered) },
          { key: "openRate", label: "Open rate", sort: (row) => row.opens / (emailRateBase(row) || 1), cell: (row) => emailRateLabel(row.opens, emailRateBase(row)) },
          { key: "clicks", label: "Clicks", sort: (row) => row.clicks, cell: (row) => String(row.clicks) },
          { key: "spam", label: "Spam reports", sort: (row) => row.spam, cell: (row) => String(row.spam) },
          { key: "clickRate", label: "Click rate", sort: (row) => row.clicks / (emailRateBase(row) || 1), cell: (row) => emailRateLabel(row.clicks, emailRateBase(row)) },
          { key: "bounces", label: "Bounces", sort: (row) => row.hard + row.soft, cell: (row) => String(row.hard + row.soft) },
          { key: "bounceRate", label: "Bounce rate", sort: (row) => (row.hard + row.soft) / (row.sent || 1), cell: (row) => emailRateLabel(row.hard + row.soft, row.sent) },
          { key: "hardRate", label: "Hard bounce rate", sort: (row) => row.hard / (row.sent || 1), cell: (row) => emailRateLabel(row.hard, row.sent) },
          { key: "hard", label: "Hard bounces", sort: (row) => row.hard, cell: (row) => String(row.hard) },
          { key: "softRate", label: "Soft bounce rate", sort: (row) => row.soft / (row.sent || 1), cell: (row) => emailRateLabel(row.soft, row.sent) },
          { key: "soft", label: "Soft bounces", sort: (row) => row.soft, cell: (row) => String(row.soft) },
          { key: "replyRate", label: "Reply rate", sort: () => 0, cell: () => "—" },
          { key: "replies", label: "Replies", sort: (row) => row.replies, cell: (row) => String(row.replies) },
          { key: "unsubscribes", label: "Unsubscribes", sort: (row) => row.unsubscribes, cell: (row) => String(row.unsubscribes) },
        ]}
      />
    </main>
  );
}
