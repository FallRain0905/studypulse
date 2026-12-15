import { Atom } from 'lucide-react';
import bundle from '../../../data/dahua';
import { SubjectWorkspace, type WorkspaceProps } from '../SubjectWorkspace';

export default function DahuaEntry(props: WorkspaceProps) {
  return <SubjectWorkspace {...props} bundle={bundle} icon={Atom} />;
}
