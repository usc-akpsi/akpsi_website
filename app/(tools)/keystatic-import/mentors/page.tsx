import { getAzGroups } from "@/lib/content";
import MentorImporter from "./MentorImporter";

export default function MentorImportPage() {
  // The site's groups fill the first dropdown; the preview then uses the editor's current list.
  const groups = getAzGroups({ includeHidden: true }).map((g) => ({ id: g.id, label: `${g.badge} (${g.track})` }));
  return <MentorImporter groups={groups} />;
}
