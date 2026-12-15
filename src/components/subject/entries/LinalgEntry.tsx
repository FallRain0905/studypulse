import { Sigma } from 'lucide-react';
import bundle from '../../../data/linalg';
import { SubjectWorkspace, type WorkspaceProps } from '../SubjectWorkspace';

export default function LinalgEntry(props: WorkspaceProps) {
  return <SubjectWorkspace {...props} bundle={bundle} icon={Sigma} />;
}
