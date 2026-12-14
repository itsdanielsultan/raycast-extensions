import { LaunchProps, showHUD } from "@raycast/api";
import { showFailureToast } from "@raycast/utils";
import { connect } from "./core/spaces";
import { required } from "./core/dates";

export default async function QuickAdd({ arguments: args }: LaunchProps<{ arguments: Arguments.AddTask }>) {
  try {
    const title = required(args.title, "Task title");
    const { api, label } = await connect();
    await api.addTask(title);
    await showHUD("Added to " + label + " Inbox");
  } catch (e) {
    await showFailureToast(e, { title: "Could Not Confirm Task" });
  }
}
