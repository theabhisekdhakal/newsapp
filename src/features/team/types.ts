// Mirrors backend/accounts/serializers.py — TeamMemberSerializer.
import type { ReporterLevel } from '@/features/accounts/types';

export interface TeamMember {
  id: number;
  full_name: string;
  full_name_np: string;
  photo: string | null;
  designation: string;
  /** '' for the superadmin standing in as Editor-in-Chief. */
  level: ReporterLevel | '';
  bio: string;
  social_links: Record<string, string>;
  is_editor_in_chief: boolean;
}
