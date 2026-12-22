import { ArrowRight, Workflow } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { beginSession, type Plan } from '../workflowState';

interface Props {
  file?: Blob;
  name?: string;
  plan?: Plan;
  label?: string;
}

export default function WorkflowLink({ file, name, plan, label = 'Continue editing' }: Props) {
  const navigate = useNavigate();
  return (
    <button type="button" className="pb-work-link" onClick={() => {
      if (file) {
        const source = file instanceof File ? file : new File([file], name ?? 'image', { type: file.type });
        beginSession(source, plan, !!plan);
      }
      navigate('/workflow');
    }}>
      <Workflow size={17} /> {label} <ArrowRight size={16} />
    </button>
  );
}

