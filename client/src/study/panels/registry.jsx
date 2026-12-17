import { BookOpen, Bot, FileText, HelpCircle, Layers, NotebookPen, Sparkles } from "lucide-react";
import LearningPanel from "./LearningPanel.jsx";
import NotesPanel from "./NotesPanel.jsx";
import AiNotesPanel from "./AiNotesPanel.jsx";
import PdfPanel from "./PdfPanel.jsx";
import PlaceholderPanel from "./PlaceholderPanel.jsx";

// To add a feature: add one entry here. The workspace picks it up automatically.
const PANELS = [
  { id: "learning", title: "Learning", icon: BookOpen, accent: "#2dd4bf", component: LearningPanel },
  { id: "notes", title: "Notes", icon: NotebookPen, accent: "#fbbf24", component: NotesPanel },
  { id: "assistant", title: "AI Assistant", icon: Bot, accent: "#a78bfa", planned: ["Chat about the current lesson", "Explain difficult concepts", "Summarize content"] },
  { id: "ai-notes", title: "AI Notes", icon: Sparkles, accent: "#f472b6", component: AiNotesPanel },
  { id: "pdf", title: "PDF Reader", icon: FileText, accent: "#fb7185", component: PdfPanel },
  { id: "quiz", title: "Quiz", icon: HelpCircle, accent: "#38bdf8", planned: ["Multiple-choice questions", "Results and explanations"] },
  { id: "flashcards", title: "Flashcards", icon: Layers, accent: "#a3e635", planned: ["Flip cards", "Move between cards"] },
];

export const PANEL_IDS = PANELS.map((panel) => panel.id);

export function buildPanels(props) {
  return Object.fromEntries(
    PANELS.map((panel) => {
      const Component = panel.component;
      return [panel.id, {
        ...panel,
        render: () => (Component ? <Component {...props} /> : <PlaceholderPanel {...panel} />),
      }];
    }),
  );
}