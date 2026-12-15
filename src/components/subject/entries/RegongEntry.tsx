import { Flame } from 'lucide-react';
import bundle from '../../../data/regong';
import { SubjectWorkspace, type WorkspaceProps } from '../SubjectWorkspace';

export default function RegongEntry(props: WorkspaceProps) {
  return <SubjectWorkspace {...props} bundle={bundle} icon={Flame} />;
}
