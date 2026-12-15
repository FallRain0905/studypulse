import { FlaskConical } from 'lucide-react';
import bundle from '../../../data/youceng';
import { SubjectWorkspace, type WorkspaceProps } from '../SubjectWorkspace';

export default function YoucengEntry(props: WorkspaceProps) {
  return <SubjectWorkspace {...props} bundle={bundle} icon={FlaskConical} />;
}
