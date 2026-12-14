using System.Runtime.InteropServices;

namespace AfterglowReader.SystemIntegration;

/// <summary>
/// Adds/removes the window's taskbar (dock) button through the shell's ITaskbarList.
/// <para>
/// This is deliberately used instead of <c>Window.ShowInTaskbar</c>: toggling that property makes
/// WPF destroy and recreate the window handle, which would tear down the hosted WebView2 and all
/// registered hot keys. ITaskbarList only tells Explorer to stop showing the button.
/// </para>
/// </summary>
internal static class TaskbarButton
{
    private static readonly Guid TaskbarListClassId = new("56FDF344-FD6D-11D0-958A-006097C9A090");

    /// <summary>
    /// Shows (<paramref name="visible"/> = true, ITaskbarList::AddTab) or hides
    /// (<paramref name="visible"/> = false, ITaskbarList::DeleteTab) the taskbar button.
    /// Returns false when the shell object is unavailable; callers must not treat that as fatal.
    /// </summary>
    internal static bool SetVisible(IntPtr windowHandle, bool visible)
    {
        if (windowHandle == IntPtr.Zero)
        {
            return false;
        }

        ITaskbarList? taskbarList = null;
        try
        {
            var classId = Type.GetTypeFromCLSID(TaskbarListClassId);
            if (classId is null)
            {
                return false;
            }

            taskbarList = Activator.CreateInstance(classId) as ITaskbarList;
            if (taskbarList is null)
            {
                return false;
            }

            taskbarList.HrInit();
            if (visible)
            {
                taskbarList.AddTab(windowHandle);
            }
            else
            {
                taskbarList.DeleteTab(windowHandle);
            }

            return true;
        }
        catch (Exception exception) when (exception is COMException
            or InvalidCastException
            or TypeLoadException
            or NotSupportedException
            or MemberAccessException)
        {
            return false;
        }
        finally
        {
            if (taskbarList is not null && Marshal.IsComObject(taskbarList))
            {
                Marshal.ReleaseComObject(taskbarList);
            }
        }
    }

    [ComImport]
    [Guid("56FDF342-FD6D-11D0-958A-006097C9A090")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    private interface ITaskbarList
    {
        void HrInit();

        void AddTab(IntPtr windowHandle);

        void DeleteTab(IntPtr windowHandle);

        void ActivateTab(IntPtr windowHandle);

        void SetActiveAlt(IntPtr windowHandle);
    }
}
