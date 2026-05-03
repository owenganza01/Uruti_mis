import { Request, Response, NextFunction } from 'express';
import { withDbContext } from '../../db/withDbContext.js';

export const getDashboardStats = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const personId = req.user!.personId;

    const stats = await withDbContext({ personId }, async (tx) => {
      // 1. People Statistics with breakdown
      const peopleRes = await tx.query(`
        SELECT 
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE status = 'Active') as active,
          COUNT(*) FILTER (WHERE status = 'Inactive') as inactive,
          COUNT(*) FILTER (WHERE onboarding_date >= CURRENT_DATE - INTERVAL '30 days') as recent_onboarded
        FROM persons
      `);
      
      // 2. Projects Statistics with breakdown
      const projectsRes = await tx.query(`
        SELECT 
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE status = 'Active') as active,
          COUNT(*) FILTER (WHERE status = 'Planning') as planning,
          COUNT(*) FILTER (WHERE status = 'Completed') as completed,
          COUNT(*) FILTER (WHERE status = 'On Hold') as on_hold,
          COUNT(*) FILTER (WHERE status = 'Cancelled') as cancelled
        FROM projects
      `);
      
      // 3. Assignments Statistics
      const assignmentsRes = await tx.query(`
        SELECT 
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE status = 'Active') as active,
          COUNT(*) FILTER (WHERE status = 'Pending') as pending,
          COUNT(*) FILTER (WHERE status = 'Completed') as completed
        FROM assignments
      `);
      
      // 4. Time Logs Statistics
      const timeLogsRes = await tx.query(`
        SELECT 
          COUNT(*) as total_entries,
          SUM(hours) as total_hours,
          SUM(hours) FILTER (WHERE approved = true) as approved_hours,
          COUNT(*) FILTER (WHERE approved = false) as pending_approval,
          COUNT(*) FILTER (WHERE approved = true) as approved_count,
          SUM(hours) FILTER (WHERE billable = true) as billable_hours
        FROM time_logs
      `);

      // 5. Milestones Statistics
      const milestonesRes = await tx.query(`
        SELECT 
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE status = 'Completed') as completed,
          COUNT(*) FILTER (WHERE status = 'In Progress') as in_progress,
          COUNT(*) FILTER (WHERE due_date < CURRENT_DATE AND status != 'Completed') as overdue
        FROM milestones
      `);

      // 6. Calculate workforce utilization
      const utilizationRes = await tx.query(`
        SELECT 
          COALESCE(AVG(allocation_pct), 0) as avg_allocation,
          COUNT(DISTINCT person_id) as allocated_people
        FROM project_assignments
        WHERE (end_date IS NULL OR end_date >= CURRENT_DATE)
      `);

      // 7. Resource allocation by project
      const resourceLoadRes = await tx.query(`
        SELECT 
          p.name as project_name,
          p.status,
          COUNT(pa.person_id) as people_count,
          AVG(pa.allocation_pct) as avg_allocation
        FROM projects p
        LEFT JOIN project_assignments pa ON p.id = pa.project_id
        WHERE p.status = 'Active'
        GROUP BY p.id, p.name, p.status
        ORDER BY people_count DESC
        LIMIT 5
      `);

      // 8. Top contributors (by hours logged in last 30 days)
      const topContributorsRes = await tx.query(`
        SELECT 
          p.first_name || ' ' || p.last_name as name,
          SUM(tl.hours) as hours,
          COUNT(DISTINCT tl.project_id) as projects_count
        FROM time_logs tl
        JOIN persons p ON tl.person_id = p.id
        WHERE tl.date >= CURRENT_DATE - INTERVAL '30 days'
        GROUP BY p.id, p.first_name, p.last_name
        ORDER BY hours DESC
        LIMIT 5
      `);

      // 9. Recent Activity with more detail
      const activityRes = await tx.query(`
        (SELECT 
          'person_created' as type, 
          first_name || ' ' || last_name as name,
          'Person onboarded' as description,
          created_at 
         FROM persons 
         ORDER BY created_at DESC 
         LIMIT 3)
        UNION ALL
        (SELECT 
          'project_created' as type,
          name,
          'Project created' as description,
          created_at 
         FROM projects 
         ORDER BY created_at DESC 
         LIMIT 3)
        UNION ALL
        (SELECT 
          'assignment_created' as type,
          p.first_name || ' ' || p.last_name as name,
          'Assignment created' as description,
          a.created_at 
         FROM assignments a
         JOIN persons p ON a.person_id = p.id
         ORDER BY a.created_at DESC 
         LIMIT 3)
        ORDER BY created_at DESC 
        LIMIT 10
      `);

      const people = peopleRes.rows[0];
      const projects = projectsRes.rows[0];
      const assignments = assignmentsRes.rows[0];
      const timeLogs = timeLogsRes.rows[0];
      const milestones = milestonesRes.rows[0];
      const utilization = utilizationRes.rows[0];

      // Calculate approval rate
      const totalTimeLogs = parseInt(timeLogs.total_entries || 0);
      const approvalRate = totalTimeLogs > 0 
        ? ((parseInt(timeLogs.approved_count || 0) / totalTimeLogs) * 100).toFixed(1)
        : '0';

      // Calculate workforce capacity (based on allocation)
      const avgAllocation = parseFloat(utilization.avg_allocation || 0);
      const workforceCapacity = Math.min(100, avgAllocation).toFixed(0);

      return {
        kpi: {
          totalPeople: parseInt(people.total || 0),
          activePeople: parseInt(people.active || 0),
          inactivePeople: parseInt(people.inactive || 0),
          recentOnboarded: parseInt(people.recent_onboarded || 0),
          
          totalProjects: parseInt(projects.total || 0),
          activeProjects: parseInt(projects.active || 0),
          planningProjects: parseInt(projects.planning || 0),
          completedProjects: parseInt(projects.completed || 0),
          
          totalAssignments: parseInt(assignments.total || 0),
          activeAssignments: parseInt(assignments.active || 0),
          pendingAssignments: parseInt(assignments.pending || 0),
          
          totalHours: parseFloat(timeLogs.total_hours || 0).toFixed(1),
          approvedHours: parseFloat(timeLogs.approved_hours || 0).toFixed(1),
          billableHours: parseFloat(timeLogs.billable_hours || 0).toFixed(1),
          pendingApproval: parseInt(timeLogs.pending_approval || 0),
          approvalRate: approvalRate,
          
          totalMilestones: parseInt(milestones.total || 0),
          completedMilestones: parseInt(milestones.completed || 0),
          overdueMilestones: parseInt(milestones.overdue || 0),
          
          workforceCapacity: workforceCapacity,
          allocatedPeople: parseInt(utilization.allocated_people || 0)
        },
        breakdown: {
          people: {
            active: parseInt(people.active || 0),
            inactive: parseInt(people.inactive || 0),
            activePercentage: people.total > 0 
              ? ((parseInt(people.active || 0) / parseInt(people.total)) * 100).toFixed(1)
              : '0'
          },
          projects: {
            active: parseInt(projects.active || 0),
            planning: parseInt(projects.planning || 0),
            completed: parseInt(projects.completed || 0),
            onHold: parseInt(projects.on_hold || 0)
          }
        },
        resourceLoad: resourceLoadRes.rows.map((r: any) => ({
          projectName: r.project_name,
          peopleCount: parseInt(r.people_count || 0),
          avgAllocation: parseFloat(r.avg_allocation || 0).toFixed(0)
        })),
        topContributors: topContributorsRes.rows.map((c: any) => ({
          name: c.name,
          hours: parseFloat(c.hours || 0).toFixed(1),
          projectsCount: parseInt(c.projects_count || 0)
        })),
        recentActivity: activityRes.rows
      };
    });

    res.json({ success: true, data: stats });
  } catch (err) {
    next(err);
  }
};
