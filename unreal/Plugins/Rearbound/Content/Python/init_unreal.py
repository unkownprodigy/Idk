# Unreal runs this when the editor starts: it adds the Rearbound menu.
import unreal


def menu():
    bar = unreal.ToolMenus.get().find_menu('LevelEditor.MainMenu')
    if not bar:
        return
    mine = bar.add_sub_menu(bar.get_name(), 'Rearbound', 'Rearbound', 'Rearbound')
    for time in ('sunset', 'day', 'rain', 'night'):
        entry = unreal.ToolMenuEntry(name='Rearbound_' + time, type=unreal.MultiBlockType.MENU_ENTRY)
        entry.set_label('Build the highway: ' + time)
        entry.set_string_command(unreal.ToolMenuStringCommandType.PYTHON, '', "import rearbound_setup; rearbound_setup.run('%s')" % time)
        mine.add_menu_entry('Build', entry)
    unreal.ToolMenus.get().refresh_all_widgets()


try:
    menu()
except Exception as error:
    unreal.log_warning('Rearbound: no menu (%s). In the Output Log, choose Python and type: import rearbound_setup; rearbound_setup.run()' % error)
