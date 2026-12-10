// Content editor for the site, served at /keystatic. Every schema here mirrors a
// file shape in content/ that lib/content.ts reads; keep field keys and their
// order in step with those files so saving an untouched entry changes nothing.
import { collection, config, fields, singleton } from "@keystatic/core";
import { EDITOR_REPO, EDITOR_STORAGE } from "@/lib/editor";
import { EXEC_POSITIONS } from "@/lib/exec-positions";
import { ICONS } from "@/lib/icons";

const iconOptions = Object.entries(ICONS).map(([value, icon]) => ({
  label: icon.label,
  value,
}));

const iconField = fields.select({
  label: "Icon",
  options: iconOptions,
  defaultValue: iconOptions[0].value,
});

const iconCards = (label: string, itemLabel: string) =>
  fields.array(
    fields.object({
      title: fields.text({ label: "Title", validation: { isRequired: true } }),
      description: fields.text({
        label: "Description",
        multiline: true,
        validation: { isRequired: true },
      }),
      icon: iconField,
    }),
    {
      label,
      itemLabel: (props) => props.fields.title.value || itemLabel,
    },
  );

const orderField = (description: string) =>
  fields.integer({ label: "Order", description });

const linkedinField = fields.url({ label: "LinkedIn URL" });

export default config({
  storage:
    EDITOR_STORAGE === "github"
      ? { kind: "github", repo: EDITOR_REPO }
      : { kind: "local" },
  ui: {
    brand: { name: "AKPsi USC" },
    navigation: {
      People: ["members", "mentors", "alumni"],
      Pages: ["settings", "home", "recruitment", "careers", "azGroups"],
      Media: ["companies", "gallery"],
    },
  },
  collections: {
    members: collection({
      label: "Members",
      path: "content/members/*",
      format: { data: "json" },
      slugField: "name",
      // The first column is the list's default sort: pledge class, oldest first.
      columns: ["pledgeClass", "role"],
      schema: {
        name: fields.slug({
          name: { label: "Full name", validation: { isRequired: true } },
        }),
        role: fields.select({
          label: "Exec role",
          description:
            "Picking a position puts them on the exec board, which follows this list's order. Two people in one position both show as “Co-”.",
          options: [
            { label: "Not on the exec board", value: "" },
            ...EXEC_POSITIONS.map((position) => ({ label: position, value: position })),
          ],
          defaultValue: "",
        }),
        major: fields.text({ label: "Major" }),
        pledgeClass: fields.text({
          label: "Pledge class",
          description: "e.g. “Fall 2024”. Members are grouped by this.",
        }),
        photo: fields.image({
          label: "Photo",
          description:
            "A square headshot works best; it is resized automatically. Without one, a placeholder shows.",
          directory: "assets/members",
          publicPath: "/images/members/",
        }),
        linkedin: linkedinField,
        description: fields.text({ label: "Bio", multiline: true }),
        isHidden: fields.checkbox({
          label: "Hide from website",
          description:
            "Keeps their entry here but leaves them off every page of the site, exec board included. Use it for the VP of Membership, who stays anonymous.",
        }),
      },
    }),
    alumni: collection({
      label: "Alumni",
      path: "content/alumni/*",
      format: { data: "json" },
      slugField: "name",
      columns: ["pledgeClass", "major"],
      schema: {
        name: fields.slug({
          name: { label: "Full name", validation: { isRequired: true } },
        }),
        major: fields.text({ label: "Major" }),
        pledgeClass: fields.text({ label: "Pledge class", description: "e.g. “Fall 2024”." }),
        // Same folder as members, so moving someone between the two keeps their photo.
        photo: fields.image({
          label: "Photo",
          description: "A square headshot works best; it is resized automatically.",
          directory: "assets/members",
          publicPath: "/images/members/",
        }),
        linkedin: linkedinField,
        description: fields.text({ label: "Bio", multiline: true }),
      },
    }),
    mentors: collection({
      label: "AZ Mentors",
      path: "content/mentors/*",
      format: { data: "json" },
      slugField: "name",
      schema: {
        name: fields.slug({
          name: { label: "Full name", validation: { isRequired: true } },
        }),
        photo: fields.image({
          label: "Photo",
          description:
            "A square headshot works best; it is resized automatically. Without one, a placeholder shows.",
          directory: "assets/mentors",
          publicPath: "/images/mentors/",
        }),
        linkedin: linkedinField,
        description: fields.text({
          label: "Bio",
          multiline: true,
          description: "Which AZ groups they teach is chosen on each group's page, under AZ Groups.",
        }),
      },
    }),
    azGroups: collection({
      label: "AZ Groups",
      path: "content/az-groups/*",
      format: { data: "json" },
      slugField: "badge",
      columns: ["track", "hidden"],
      schema: {
        badge: fields.slug({
          name: {
            label: "Badge",
            description: "Short name on the pill above the title, e.g. “AZ Consulting”.",
            validation: { isRequired: true },
          },
          slug: {
            label: "Section id",
            description: "Used in the page link (careers#id). Changing it breaks existing links.",
          },
        }),
        title: fields.text({ label: "Title", validation: { isRequired: true } }),
        track: fields.text({
          label: "Track",
          description: "Short name used for the track buttons and “<Track> Mentor” labels.",
          validation: { isRequired: true },
        }),
        tagline: fields.text({
          label: "Tagline",
          multiline: true,
          validation: { isRequired: true },
        }),
        hidden: fields.checkbox({
          label: "Hide from the careers page",
          description: "The group stays here in the editor, ready to show again by unchecking this.",
        }),
        benefits: fields.array(
          fields.object({
            title: fields.text({ label: "Title", validation: { isRequired: true } }),
            description: fields.text({
              label: "Description",
              multiline: true,
              validation: { isRequired: true },
            }),
          }),
          {
            label: "What members get",
            itemLabel: (props) => props.fields.title.value || "Benefit",
          },
        ),
        mentors: fields.array(
          fields.relationship({
            label: "Mentor",
            collection: "mentors",
            validation: { isRequired: true },
          }),
          {
            label: "Mentors teaching this group",
            description: "Shown in this order; drag to reorder. Add new people under AZ Mentors first.",
            // The field holds the mentor's file name ("charlie-huang"); show it as a name.
            itemLabel: (props) =>
              props.value
                ? props.value.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
                : "Choose a mentor",
          },
        ),
        order: orderField("Position on the careers page (lower first)."),
      },
    }),
  },
  singletons: {
    settings: singleton({
      label: "Site text & contact",
      path: "content/settings",
      format: { data: "json" },
      schema: {
        heroTagline: fields.text({ label: "Home hero: line above the title", validation: { isRequired: true } }),
        heroSubtitle: fields.text({
          label: "Home hero: line below the title",
          multiline: true,
          validation: { isRequired: true },
        }),
        aboutHeading: fields.text({ label: "About: heading", validation: { isRequired: true } }),
        aboutParagraphs: fields.array(
          fields.text({ label: "Paragraph", multiline: true, validation: { isRequired: true } }),
          {
            label: "About: paragraphs",
            itemLabel: (props) => props.value.slice(0, 60) || "Paragraph",
          },
        ),
        stats: fields.array(
          fields.object({
            value: fields.text({ label: "Number", description: "e.g. “500+”", validation: { isRequired: true } }),
            label: fields.text({ label: "Label", validation: { isRequired: true } }),
          }),
          {
            label: "About: stats",
            itemLabel: (props) => `${props.fields.value.value} ${props.fields.label.value}`.trim() || "Stat",
          },
        ),
        footerTagline: fields.text({ label: "Footer tagline", multiline: true, validation: { isRequired: true } }),
        contactEmail: fields.text({ label: "Contact email", validation: { isRequired: true } }),
        instagramHandle: fields.text({
          label: "Instagram handle",
          description: "Without the @. Leave empty to hide the Instagram link.",
        }),
      },
    }),
    home: singleton({
      label: "Home page",
      path: "content/home",
      format: { data: "json" },
      schema: {
        whatYouGet: iconCards("“What you’ll get” cards", "Card"),
      },
    }),
    recruitment: singleton({
      label: "Recruitment",
      path: "content/recruitment",
      format: { data: "json" },
      schema: {
        semester: fields.text({
          label: "Rush semester",
          description: "e.g. “Spring 2027”. Shown on the timeline and the apply button.",
          validation: { isRequired: true },
        }),
        applicationFormUrl: fields.url({
          label: "Application form URL",
          description: "Leave empty to hide every Apply / Interest Form button on the site.",
        }),
        applicationDeadline: fields.datetime({
          label: "Application deadline (Pacific time)",
          description: "Leave empty to hide the deadline and countdown.",
        }),
        events: fields.array(
          fields.object({
            name: fields.text({ label: "Event name", validation: { isRequired: true } }),
            date: fields.text({
              label: "Date",
              description: "Written as it should appear, e.g. “January 20 - 26, 2026”.",
              validation: { isRequired: true },
            }),
            time: fields.text({ label: "Time" }),
            location: fields.text({ label: "Location" }),
            description: fields.text({ label: "Description", multiline: true, validation: { isRequired: true } }),
          }),
          {
            label: "Rush timeline",
            itemLabel: (props) => props.fields.name.value || "Event",
          },
        ),
        whyJoin: iconCards("“Why AZ” cards", "Card"),
        values: iconCards("Mission & values", "Value"),
        eligibility: fields.array(
          fields.object({
            title: fields.text({ label: "Title", validation: { isRequired: true } }),
            subtitle: fields.text({ label: "Subtitle", validation: { isRequired: true } }),
            icon: iconField,
          }),
          {
            label: "Eligibility requirements",
            itemLabel: (props) => props.fields.title.value || "Requirement",
          },
        ),
        eligibilityNote: fields.text({ label: "Eligibility note", multiline: true }),
        faq: fields.array(
          fields.object({
            question: fields.text({ label: "Question", validation: { isRequired: true } }),
            answer: fields.text({ label: "Answer", multiline: true, validation: { isRequired: true } }),
          }),
          {
            label: "FAQ",
            itemLabel: (props) => props.fields.question.value || "Question",
          },
        ),
      },
    }),
    careers: singleton({
      label: "Careers page",
      path: "content/careers",
      format: { data: "json" },
      schema: {
        azGroupsIntro: fields.text({
          label: "AZ groups intro",
          multiline: true,
          validation: { isRequired: true },
        }),
        testimonials: fields.array(
          fields.object({
            name: fields.text({ label: "Name", validation: { isRequired: true } }),
            photo: fields.image({
              label: "Photo",
              directory: "public/images/testimonials",
              publicPath: "/images/testimonials/",
              validation: { isRequired: true },
            }),
            quote: fields.text({ label: "Quote", multiline: true, validation: { isRequired: true } }),
            title: fields.text({
              label: "Title",
              description: "e.g. “Analyst at Goldman Sachs”.",
              validation: { isRequired: true },
            }),
          }),
          {
            label: "Testimonials",
            itemLabel: (props) => props.fields.name.value || "Testimonial",
          },
        ),
      },
    }),
    companies: singleton({
      label: "Company logos",
      path: "content/companies",
      format: { data: "json" },
      schema: {
        companies: fields.array(
          fields.object({
            name: fields.text({ label: "Company", validation: { isRequired: true } }),
            logo: fields.image({
              label: "Logo",
              description: "Transparent PNG or SVG works best.",
              directory: "public/images/companies",
              publicPath: "/images/companies/",
              validation: { isRequired: true },
            }),
          }),
          {
            label: "Where our members work",
            itemLabel: (props) => props.fields.name.value || "Company",
          },
        ),
      },
    }),
    gallery: singleton({
      label: "Photo gallery",
      path: "content/gallery",
      format: { data: "json" },
      schema: {
        photos: fields.array(
          fields.object({
            src: fields.image({
              label: "Photo",
              directory: "public/images/gallery",
              publicPath: "/images/gallery/",
              validation: { isRequired: true },
            }),
            alt: fields.text({
              label: "Description",
              description: "What the photo shows, for screen readers.",
              validation: { isRequired: true },
            }),
          }),
          {
            label: "Home page photo grid",
            itemLabel: (props) => props.fields.alt.value || "Photo",
          },
        ),
      },
    }),
  },
});
