using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;

namespace FastFinance;

internal static class AppIdentity
{
	private struct PropertyKey
	{
		public Guid Format;

		public uint Id;
	}

	[StructLayout(LayoutKind.Explicit, Size = 24)]
	private struct PropVariant
	{
		[FieldOffset(0)]
		public ushort Type;

		[FieldOffset(8)]
		public nint Text;
	}

	[ComImport]
	[Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99")]
	[InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
	private interface IPropertyStore
	{
		void GetCount(out uint count);

		void GetAt(uint index, out PropertyKey key);

		void GetValue(in PropertyKey key, out PropVariant value);

		void SetValue(in PropertyKey key, in PropVariant value);

		void Commit();
	}

	internal const string IconFile = "FAST Finance Green.ico";

	private const string ApplicationId = "FASTTechnologies.FASTFinance.Sheets";

	private const string ShortcutFile = "FAST Finance.lnk";

	private static readonly Guid ShellLink = new Guid("00021401-0000-0000-C000-000000000046");

	private static readonly PropertyKey AppIdProperty = new PropertyKey
	{
		Format = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3"),
		Id = 5u
	};

	internal static void UseForProcess()
	{
		SetCurrentProcessExplicitAppUserModelID("FASTTechnologies.FASTFinance.Sheets");
	}

	internal static int RegisterShortcuts(bool includeDesktop)
	{
		bool num = RegisterShortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "FAST Finance for Sheets", "FAST Finance.lnk"));
		bool flag = !includeDesktop || RegisterShortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "FAST Finance.lnk"));
		if (!(num && flag))
		{
			return 1;
		}
		return 0;
	}

	private static bool RegisterShortcut(string path)
	{
		if (!File.Exists(path))
		{
			return false;
		}
		object obj = null;
		try
		{
			obj = Activator.CreateInstance(Type.GetTypeFromCLSID(ShellLink, throwOnError: true));
			IPersistFile persistFile = (IPersistFile)obj;
			IPropertyStore propertyStore = (IPropertyStore)obj;
			persistFile.Load(path, 2);
			PropVariant value = new PropVariant
			{
				Type = 31,
				Text = Marshal.StringToCoTaskMemUni("FASTTechnologies.FASTFinance.Sheets")
			};
			try
			{
				propertyStore.SetValue(in AppIdProperty, in value);
				propertyStore.Commit();
				persistFile.Save(path, fRemember: true);
			}
			finally
			{
				Marshal.FreeCoTaskMem(value.Text);
			}
			return true;
		}
		catch (Exception ex) when (((ex is COMException || ex is IOException || ex is UnauthorizedAccessException || ex is InvalidCastException) ? 1 : 0) != 0)
		{
			return false;
		}
		finally
		{
			if (obj != null)
			{
				Marshal.ReleaseComObject(obj);
			}
		}
	}

	[DllImport("shell32.dll", CharSet = CharSet.Unicode, ExactSpelling = true)]
	private static extern int SetCurrentProcessExplicitAppUserModelID(string applicationId);
}
