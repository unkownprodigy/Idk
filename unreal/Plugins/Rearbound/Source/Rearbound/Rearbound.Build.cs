using UnrealBuildTool;

public class Rearbound : ModuleRules
{
	public Rearbound(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.NoPCHs; // RideCore, RideBodies and RideGame know nothing of Unreal
		bUseUnity = false;
		CppStandard = CppStandardVersion.Cpp20;
		PublicDependencyModuleNames.AddRange(new string[] { "Core", "CoreUObject", "Engine", "InputCore" });
	}
}
