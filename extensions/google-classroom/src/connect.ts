import { showHUD } from "@raycast/api";
import { showFailureToast } from "@raycast/utils";
import { getCourses, getCourseWork } from "./api/classroom";
import { withGoogleAuth } from "./components/withGoogleAuth";

export default withGoogleAuth(async () => {
  try {
    const courses = await getCourses({ activeOnly: true, force: true });
    if (courses[0]) await getCourseWork(courses[0].id, { force: true });
    await showHUD(`Google Classroom connected · ${courses.length} active courses`);
  } catch (error) {
    await showFailureToast(error, { title: "Could Not Connect Google Classroom" });
  }
});
