using System;
using System.Windows.Forms;

namespace FastFinance;

internal static class Program
{
	[STAThread]
	private static int Main(string[] args)
	{
		if (args.Length != 0 && args[0] == "--register-shortcuts")
		{
			return AppIdentity.RegisterShortcuts(args != null && args.Length == 2 && args[1] == "--desktop");
		}
		AppIdentity.UseForProcess();
		ApplicationConfiguration.Initialize();
		Application.Run(new FinanceWindow());
		return 0;
	}
}
