import { Droplets } from 'lucide-react';
import bundle from '../../../data/fluid';
import { SubjectWorkspace, type WorkspaceProps } from '../SubjectWorkspace';

export default function FluidEntry(props: WorkspaceProps) {
  return <SubjectWorkspace {...props} bundle={bundle} icon={Droplets} />;
}
