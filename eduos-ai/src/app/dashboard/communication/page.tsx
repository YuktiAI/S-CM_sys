import { getSession } from "@/lib/data/session";
import { getAnnouncements } from "@/lib/data/announcements";
import { getClassesWithSections } from "@/lib/data/academics";
import { CommunicationClient } from "@/components/communication/communication-client";

export default async function CommunicationPage() {
  const session = await getSession();
  if (!session) return null;

  const [announcements, classes] = await Promise.all([
    getAnnouncements(session.institution.id),
    getClassesWithSections(session.institution.id),
  ]);

  return (
    <CommunicationClient
      announcements={announcements}
      role={session.appUser.role}
      institutionName={session.institution.name}
      classes={classes.map((c) => ({ id: c.id, name: c.name }))}
    />
  );
}
