import { Link, useParams } from "react-router-dom";
import { Compass } from "lucide-react";

import { courseById } from "../../data/journey";
import { EmptyState, PageShell } from "../../components/ui";
import JourneyCurriculum from "./JourneyCurriculum";
import JourneyCourse from "./JourneyCourse";
import "./journey.css";

export default function Journey() {
  const { courseId } = useParams();
  const course = courseId ? courseById(courseId) : undefined;

  if (courseId && !course) {
    return (
      <PageShell className="jr-page">
        <EmptyState
          title="Course not found"
          description="That course is not part of the Research Journey. The curriculum lists all nine."
          figure={
            <span className="jr-empty-icon" aria-hidden="true">
              <Compass className="h-6 w-6" />
            </span>
          }
          action={
            <Link to="/journey" className="ui-button ui-button-primary">
              Back to the curriculum
            </Link>
          }
        />
      </PageShell>
    );
  }

  return course ? (
    <JourneyCourse key={course.id} course={course} />
  ) : (
    <JourneyCurriculum />
  );
}
