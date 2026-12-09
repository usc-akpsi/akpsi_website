export interface Member {
  id: string;
  name: string;
  role?: string;
  major?: string;
  /** Missing for members imported without a headshot; a placeholder renders. */
  photo?: string;
  linkedin?: string;
  pledgeClass?: string;
  isExec: boolean;
  isAlumni?: boolean;
  description?: string;
  /** Position within its pledge class; unset entries sort last, by name. */
  order?: number;
  /** Position on the executive board; only meaningful when isExec. */
  execOrder?: number;
}

export interface Mentor {
  id: string;
  name: string;
  /** Missing when their member profile had no headshot; a placeholder renders. */
  photo?: string;
  linkedin?: string;
  description?: string;
}

export interface AzGroup {
  /** Slug; also the section's anchor id on the careers page (e.g. "azc"). */
  id: string;
  badge: string;
  title: string;
  /** Short name used for the track buttons and "<track> Mentor" labels. */
  track: string;
  tagline: string;
  benefits: { title: string; description: string }[];
  /** Kept in the editor but left off the careers page. */
  hidden: boolean;
  order?: number;
  /** In the order the group lists them; one mentor may teach several groups. */
  mentors: Mentor[];
}

export interface Event {
  id: string;
  name: string;
  date: string;
  time?: string;
  location?: string;
  description: string;
}

export interface Testimonial {
  id: string;
  name: string;
  photo: string;
  quote: string;
  title: string;
}

export interface FAQ {
  id: string;
  question: string;
  answer: string;
}

export interface Company {
  id: string;
  name: string;
  logo: string;
}

export interface Photo {
  id: string;
  src: string;
  alt: string;
}
